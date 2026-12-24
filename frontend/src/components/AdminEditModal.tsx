import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Game } from '../types';

interface AdminEditModalProps {
  game: Game | null;
  onClose: () => void;
  onSaved: (updated: Game) => void;
}

export const AdminEditModal: React.FC<AdminEditModalProps> = ({
  game,
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('action');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [moderationStatus, setModerationStatus] = useState<
    'approved' | 'flagged'
  >('approved');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!game) return;
    setTitle(game.title);
    setCategory(game.category);
    setDescription(game.description);
    setRules(game.rules);
    setModerationStatus(game.moderationStatus);
    setError(null);
  }, [game]);

  if (!game) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateGame(game.id, {
        title,
        category,
        description,
        rules,
        moderationStatus,
      });
      onSaved(res.game);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update game');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="creator-pill">ADMIN CONTROL // 管理者</span>
            <h2>Edit Game: {game.title}</h2>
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

        <form onSubmit={handleSave} className="creator-form">
          <div className="form-row">
            <label className="flex-1">
              Title
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>
            <label style={{ width: '130px' }}>
              Category
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              />
            </label>
            <label style={{ width: '130px' }}>
              Visibility
              <select
                value={moderationStatus}
                onChange={(e) =>
                  setModerationStatus(e.target.value as 'approved' | 'flagged')
                }
              >
                <option value="approved">Approved</option>
                <option value="flagged">Hidden (Flagged)</option>
              </select>
            </label>
          </div>

          <label>
            Description
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </label>

          <label>
            Rules
            <textarea
              rows={2}
              value={rules}
              onChange={(e) => setRules(e.target.value)}
            />
          </label>

          {error && <div className="error-banner">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
