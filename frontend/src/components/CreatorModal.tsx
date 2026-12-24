import React, { useState } from 'react';
import { api } from '../api/client';
import { Game, GameCategory } from '../types';

interface CreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublished: (game: Game) => void;
}

function pickAptIconAndColor(
  text: string,
  category: string,
): { emoji: string; color: string } {
  const lower = `${text} ${category}`.toLowerCase();
  if (/chess|strategy|king/.test(lower)) return { emoji: '♟️', color: '#8b5cf6' };
  if (/ludo|dice|board/.test(lower)) return { emoji: '🎲', color: '#ffb703' };
  if (/spell|word|bee|vocab/.test(lower)) return { emoji: '🐝', color: '#ffb703' };
  if (/bag|pack|school/.test(lower)) return { emoji: '🎒', color: '#a78bfa' };
  if (/cross|road|car|race|drift/.test(lower)) return { emoji: '🏎️', color: '#ff6b9d' };
  if (/soccer|football|ball|sport|tennis|cricket/.test(lower))
    return { emoji: '⚽', color: '#06d6a0' };
  if (/space|shoot|laser|rocket|alien/.test(lower))
    return { emoji: '🚀', color: '#ef233c' };
  if (/puzzle|maze|logic/.test(lower)) return { emoji: '🧩', color: '#a78bfa' };
  if (/music|rhythm|beat/.test(lower)) return { emoji: '🎵', color: '#f472b6' };
  return { emoji: '🕹️', color: '#ffb703' };
}

export const CreatorModal: React.FC<CreatorModalProps> = ({
  isOpen,
  onClose,
  onPublished,
}) => {
  const [createMode, setCreateMode] = useState<'ai' | 'link'>('ai');
  const [idea, setIdea] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [category, setCategory] = useState<GameCategory>('action');
  const [playUrl, setPlayUrl] = useState('');
  const [htmlCode, setHtmlCode] = useState<string | null>(null);
  const [accentColor, setAccentColor] = useState('#ffb703');
  const [thumbnailEmoji, setThumbnailEmoji] = useState('🕹️');
  const [assisting, setAssisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refining, setRefining] = useState(false);
  const [refinePrompt, setRefinePrompt] = useState('');
  const [studioTab, setStudioTab] = useState<'details' | 'preview' | 'code'>(
    'details',
  );
  const [error, setError] = useState<string | null>(null);
  const [moderationNote, setModerationNote] = useState<string | null>(null);

  if (!isOpen) return null;

  const MIN_PROMPT_LENGTH = 100;

  const handleGenerateGame = async () => {
    if (createMode === 'ai' && idea.trim().length < MIN_PROMPT_LENGTH) {
      setError(
        `Please describe your game in at least ${MIN_PROMPT_LENGTH} characters (controls, goal, and theme) so AI builds it accurately.`,
      );
      return;
    }
    setError(null);
    setModerationNote(null);
    setAssisting(true);
    try {
      const res = await api.generateGame(idea);
      if (res.underConstruction) {
        setHtmlCode(null);
        setModerationNote(null);
        setError(
          res.message ||
            '🚧 Under Construction: This game will be featured in a future update!',
        );
        return;
      }
      setTitle(res.title);
      setDescription(res.description);
      setRules(res.rules);
      setCategory(res.category);
      setThumbnailEmoji(res.thumbnailEmoji);
      setAccentColor(res.accentColor);
      setHtmlCode(res.htmlCode);
      setStudioTab('preview');
      setModerationNote(
        res.source === 'llm'
          ? `AI built a playable ${res.category.toUpperCase()} game (Live LLM)! Test it in Preview or edit in Code.`
          : `Built a playable ${res.category.toUpperCase()} game (${res.message || 'Arcade Engine'}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI game generation failed');
    } finally {
      setAssisting(false);
    }
  };

  const handleRefineGame = async () => {
    if (!htmlCode || !refinePrompt.trim()) return;
    setError(null);
    setRefining(true);
    try {
      const res = await api.refineGame(htmlCode, refinePrompt);
      setHtmlCode(res.htmlCode);
      setRefinePrompt('');
      setModerationNote(
        res.source === 'llm'
          ? 'Updated game code with AI!'
          : res.message || 'You can edit the code directly in the Code tab.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refine failed');
    } finally {
      setRefining(false);
    }
  };

  const handleAiAssist = async () => {
    setError(null);
    setModerationNote(null);
    setAssisting(true);
    try {
      const res = await api.creatorAssist(idea, title || undefined);
      setTitle(res.title);
      setDescription(res.description);
      setRules(res.rules);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI assist failed');
    } finally {
      setAssisting(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createMode === 'ai' && !htmlCode) {
      setError('Click "✨ Generate Game" first to build your playable game.');
      return;
    }
    setError(null);
    setModerationNote(null);
    setSubmitting(true);
    try {
      const apt = pickAptIconAndColor(`${idea} ${title}`, category);
      const finalEmoji =
        createMode === 'ai' && thumbnailEmoji !== '🕹️'
          ? thumbnailEmoji
          : apt.emoji;
      const finalColor =
        createMode === 'ai' && accentColor !== '#ffb703'
          ? accentColor
          : apt.color;

      const mod = await api.moderateGame({
        title,
        description,
        rules: rules || 'Use mouse or keyboard controls to play!',
        playUrl: createMode === 'link' ? playUrl : '',
      });
      if (!mod.approved) {
        setError(`Moderation check failed: ${mod.reason}`);
        setSubmitting(false);
        return;
      }
      setModerationNote(mod.reason);

      const res = await api.publishGame({
        title,
        description,
        rules: rules || 'Use mouse or keyboard controls to play!',
        category,
        playUrl: createMode === 'link' ? playUrl : undefined,
        htmlCode: createMode === 'ai' ? htmlCode ?? undefined : undefined,
        accentColor: finalColor,
        thumbnailEmoji: finalEmoji,
      });
      onPublished(res.game);
      setIdea('');
      setTitle('');
      setDescription('');
      setRules('');
      setPlayUrl('');
      setHtmlCode(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish game');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="creator-pill">CREATOR STUDIO // クリエイター</span>
            <h2>Publish a Game to the Feed</h2>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={createMode === 'ai' ? 'active' : ''}
            onClick={() => {
              setCreateMode('ai');
              setError(null);
            }}
          >
            ✨ Create with AI Prompt
          </button>
          <button
            type="button"
            className={createMode === 'link' ? 'active' : ''}
            onClick={() => {
              setCreateMode('link');
              setError(null);
            }}
          >
            🔗 Link External Game
          </button>
        </div>

        <div className="ai-assist-box">
          <label>
            {createMode === 'ai'
              ? `Describe the game you want AI to build (${idea.trim().length}/${MIN_PROMPT_LENGTH} chars min)`
              : 'AI Creator Assistant (auto-fill metadata)'}
            <div className="ai-assist-row">
              <textarea
                rows={createMode === 'ai' ? 3 : 1}
                placeholder={
                  createMode === 'ai'
                    ? 'Describe the mechanics, controls, and win/loss goal (min 100 chars)... e.g. A fast typewriter game where retro words appear on screen and you type them before the 45-second timer ends.'
                    : 'e.g. Retro space dodge game with neon asteroids'
                }
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
              />
              <button
                type="button"
                className="btn-secondary"
                onClick={
                  createMode === 'ai' ? handleGenerateGame : handleAiAssist
                }
                disabled={
                  assisting ||
                  (createMode === 'ai' &&
                    idea.trim().length < MIN_PROMPT_LENGTH)
                }
              >
                {assisting
                  ? 'Building...'
                  : createMode === 'ai'
                    ? '✨ Generate Game'
                    : '✨ Auto-Fill'}
              </button>
            </div>
          </label>
        </div>

        <form onSubmit={handlePublish} className="creator-form">
          {createMode === 'ai' && htmlCode && (
            <div className="studio-tabs">
              <button
                type="button"
                className={studioTab === 'preview' ? 'active' : ''}
                onClick={() => setStudioTab('preview')}
              >
                ▶ Live Preview
              </button>
              <button
                type="button"
                className={studioTab === 'code' ? 'active' : ''}
                onClick={() => setStudioTab('code')}
              >
                {'</>'} Edit Code
              </button>
              <button
                type="button"
                className={studioTab === 'details' ? 'active' : ''}
                onClick={() => setStudioTab('details')}
              >
                📝 Details
              </button>
            </div>
          )}

          {createMode === 'ai' && htmlCode && studioTab === 'preview' && (
            <div className="studio-preview-box">
              <iframe
                srcDoc={htmlCode}
                title={title || 'AI Game Preview'}
                sandbox="allow-scripts"
              />
              <div className="ai-assist-row" style={{ marginTop: '8px' }}>
                <input
                  type="text"
                  placeholder="Ask AI to tweak it (e.g. make it faster, add 2x combo)..."
                  value={refinePrompt}
                  onChange={(e) => setRefinePrompt(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleRefineGame}
                  disabled={refining || !refinePrompt.trim()}
                >
                  {refining ? 'Updating...' : '✨ Refine'}
                </button>
              </div>
            </div>
          )}

          {createMode === 'ai' && htmlCode && studioTab === 'code' && (
            <textarea
              rows={12}
              className="studio-code-editor"
              value={htmlCode}
              onChange={(e) => setHtmlCode(e.target.value)}
            />
          )}

          {(createMode === 'link' || !htmlCode || studioTab === 'details') && (
            <>
              <div className="form-row">
                <label className="flex-1">
                  Game Title *
                  <input
                    type="text"
                    placeholder="Neon Asteroid Dodge"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </label>
                <label style={{ width: '140px' }}>
                  Category
                  <input
                    type="text"
                    list="category-suggestions"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="action, puzzle..."
                  />
                  <datalist id="category-suggestions">
                    <option value="action" />
                    <option value="sports" />
                    <option value="puzzle" />
                    <option value="board" />
                    <option value="racing" />
                    <option value="strategy" />
                    <option value="shooter" />
                    <option value="rhythm" />
                  </datalist>
                </label>
              </div>

              {createMode === 'link' && (
                <label>
                  Game URL / HTML5 Bundle Link *
                  <input
                    type="text"
                    placeholder="https://example.com/my-html5-game"
                    value={playUrl}
                    onChange={(e) => setPlayUrl(e.target.value)}
                    required
                  />
                </label>
              )}

              <label>
                Short Description *
                <textarea
                  rows={2}
                  placeholder="Fast-paced browser arcade game..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </label>
            </>
          )}

          {moderationNote && (
            <div className="success-banner">✓ {moderationNote}</div>
          )}
          {error && <div className="error-banner">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Checking & Publishing...' : 'Publish to Home Feed'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
