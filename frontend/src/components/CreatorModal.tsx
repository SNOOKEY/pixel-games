import React, { useState } from 'react';
import { api } from '../api/client';
import { Game, GameCategory } from '../types';

interface CreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublished: (game: Game) => void;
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
  const [error, setError] = useState<string | null>(null);
  const [moderationNote, setModerationNote] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerateGame = async () => {
    if (!idea.trim()) {
      setError('Describe your game prompt first!');
      return;
    }
    setError(null);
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
      setModerationNote(
        res.source === 'llm'
          ? `AI built a playable ${res.category.toUpperCase()} game (Live LLM)!`
          : `Built a playable ${res.category.toUpperCase()} game (${res.message || 'Arcade Engine'}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI game generation failed');
    } finally {
      setAssisting(false);
    }
  };

  const handleAiAssist = async () => {
    setError(null);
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
      const mod = await api.moderateGame({
        title,
        description,
        rules,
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
        rules,
        category,
        playUrl: createMode === 'link' ? playUrl : undefined,
        htmlCode: createMode === 'ai' ? htmlCode ?? undefined : undefined,
        accentColor,
        thumbnailEmoji,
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
              ? 'Describe the game you want AI to build & categorize'
              : 'AI Creator Assistant (auto-fill metadata)'}
            <div className="ai-assist-row">
              <input
                type="text"
                placeholder={
                  createMode === 'ai'
                    ? 'e.g. Fast neon asteroid dodge or soccer ball catcher'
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
                disabled={assisting}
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
            <label style={{ width: '130px' }}>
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
                <option value="racing" />
                <option value="strategy" />
                <option value="shooter" />
                <option value="rhythm" />
                <option value="platformer" />
              </datalist>
            </label>
            <label style={{ width: '76px' }}>
              Icon
              <input
                type="text"
                value={thumbnailEmoji}
                onChange={(e) => setThumbnailEmoji(e.target.value)}
                maxLength={4}
              />
            </label>
            <label style={{ width: '76px' }}>
              Accent
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
              />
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

          <label>
            How-to-Play Rules
            <textarea
              rows={2}
              placeholder="Arrow keys to move, space to boost..."
              value={rules}
              onChange={(e) => setRules(e.target.value)}
            />
          </label>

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
