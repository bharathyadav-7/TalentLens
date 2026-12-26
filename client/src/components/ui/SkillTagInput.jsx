import { useState } from 'react';
import { Badge } from './Badge';
import { Button } from './Button';

export function SkillTagInput({
  id,
  label,
  value = [],
  onChange,
  placeholder = 'Type a skill and press Enter (e.g. React, Node.js)',
  helperText,
  error,
}) {
  const [draft, setDraft] = useState('');

  const addSkills = (rawText) => {
    const parts = rawText
      .split(',')
      .map((s) => s.trim().toLowerCase().replace(/\s+/g, ' '))
      .filter(Boolean);

    if (parts.length === 0) return;

    const existing = new Set(value.map((s) => s.toLowerCase()));
    const next = [...value];
    for (const part of parts) {
      if (!existing.has(part)) {
        existing.add(part);
        next.push(part);
      }
    }
    onChange(next);
    setDraft('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addSkills(draft);
    } else if (e.key === 'Backspace' && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const removeSkill = (skillToRemove) => {
    onChange(value.filter((s) => s !== skillToRemove));
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-text">
          {label}
        </label>
      )}

      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addSkills(draft);
          }}
          placeholder={placeholder}
          className={`flex-1 rounded-xl border bg-white/5 px-3.5 py-2.5 text-sm text-text placeholder:text-muted/80 transition-colors duration-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 ${
            error ? 'border-danger/70' : 'border-glass-border hover:border-glass-border-strong'
          }`}
        />
        <Button
          variant="secondary"
          type="button"
          onClick={() => addSkills(draft)}
          disabled={!draft.trim()}
        >
          Add
        </Button>
      </div>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {value.map((skill) => (
            <Badge key={skill} tone="primary" size="sm" className="gap-1.5 pr-1.5">
              <span>{skill}</span>
              <button
                type="button"
                onClick={() => removeSkill(skill)}
                aria-label={`Remove ${skill}`}
                className="rounded-full p-0.5 hover:bg-white/20"
              >
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </Badge>
          ))}
        </div>
      )}

      {error ? (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-muted">{helperText}</p>
      ) : null}
    </div>
  );
}
