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
  const [idea, setIdea] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [category, setCategory] = useState<GameCategory>('action');
  const [playUrl, setPlayUrl] = useState('');
  const [accentColor, setAccentColor] = useState('#6366f1');
  const [thumbnailEmoji, setThumbnailEmoji] = useState('🕹️');
  const [assisting, setAssisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moderationNote, setModerationNote] = useState<string | null>(null);

  if (!isOpen) return null;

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
    setError(null);
    setModerationNote(null);
    setSubmitting(true);
    try {
      const mod = await api.moderateGame({
        title,
        description,
        rules,
        playUrl,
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
        playUrl,
        accentColor,
        thumbnailEmoji,
      });
      onPublished(res.game);
      setIdea('');
      setTitle('');
      setDescription('');
      setRules('');
      setPlayUrl('');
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
            <span className="creator-pill">CREATOR STUDIO</span>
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

        <div className="ai-assist-box">
          <label>
            AI Creator Assistant (describe your game idea)
            <div className="ai-assist-row">
              <input
                type="text"
                placeholder="e.g. Retro space dodge game with neon asteroids"
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
              />
              <button
                type="button"
                className="btn-secondary"
                onClick={handleAiAssist}
                disabled={assisting}
              >
                {assisting ? 'Generating...' : '✨ Auto-Fill'}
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
            <label style={{ width: '120px' }}>
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GameCategory)}
              >
                <option value="action">Action</option>
                <option value="sports">Sports</option>
              </select>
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
            <label style={{ width: '90px' }}>
              Accent
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
              />
            </label>
          </div>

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
