import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Picker from '@emoji-mart/react';
import data from '@emoji-mart/data';
import { useState, useRef, useEffect } from 'react';
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  List, ListOrdered, Quote, Code, Link as LinkIcon,
  ImageIcon, Undo2, Redo2, FileCode, Eye, AlignLeft,
  AlignCenter, AlignRight, Heading1, Heading2, Heading3,
  Minus, Smile,
} from 'lucide-react';

// ─── Poker emoji catalogue ─────────────────────────────────────────────────
const POKER_GROUPS = [
  {
    label: 'Card Suits',
    items: [
      { native: '♠', name: 'Spade (filled)',          color: '#e2e8f0' },
      { native: '♥', name: 'Heart (filled)',           color: '#ef4444' },
      { native: '♦', name: 'Diamond (filled)',         color: '#ef4444' },
      { native: '♣', name: 'Club (filled)',            color: '#e2e8f0' },
      { native: '♤', name: 'Spade (outline)',          color: '#94a3b8' },
      { native: '♡', name: 'Heart (outline)',          color: '#fca5a5' },
      { native: '♢', name: 'Diamond (outline)',        color: '#fca5a5' },
      { native: '♧', name: 'Club (outline)',           color: '#94a3b8' },
    ],
  },
  {
    label: 'Casino & Cards',
    items: [
      { native: '🃏', name: 'Joker Card' },
      { native: '🎰', name: 'Slot Machine' },
      { native: '🎲', name: 'Dice' },
      { native: '🎴', name: 'Flower Playing Cards' },
      { native: '🎯', name: 'Bullseye / Target' },
      { native: '🎳', name: 'Bowling' },
      { native: '🎪', name: 'Circus Tent' },
      { native: '🎭', name: 'Performing Arts' },
    ],
  },
  {
    label: 'Money & Stack',
    items: [
      { native: '💰', name: 'Money Bag' },
      { native: '💵', name: 'Dollar Bill' },
      { native: '💴', name: 'Yen Note' },
      { native: '💶', name: 'Euro Note' },
      { native: '💸', name: 'Flying Money' },
      { native: '🤑', name: 'Money-Mouth Face' },
      { native: '💎', name: 'Gem Stone' },
      { native: '💳', name: 'Credit Card' },
    ],
  },
  {
    label: 'Achievements',
    items: [
      { native: '🏆', name: 'Trophy' },
      { native: '🥇', name: '1st Place Medal' },
      { native: '🥈', name: '2nd Place Medal' },
      { native: '🥉', name: '3rd Place Medal' },
      { native: '🏅', name: 'Sports Medal' },
      { native: '🎖️', name: 'Military Medal' },
      { native: '👑', name: 'Crown' },
      { native: '🌟', name: 'Glowing Star' },
    ],
  },
  {
    label: 'Reactions & Vibes',
    items: [
      { native: '🔥', name: 'Fire — on a heater' },
      { native: '⭐', name: 'Star' },
      { native: '💫', name: 'Dizzy Star' },
      { native: '✨', name: 'Sparkles' },
      { native: '🎉', name: 'Party Popper' },
      { native: '🎊', name: 'Confetti Ball' },
      { native: '😎', name: 'Cool Face' },
      { native: '🤞', name: 'Fingers Crossed' },
      { native: '👊', name: 'Fist Bump' },
      { native: '🤜', name: 'Right Fist' },
      { native: '💪', name: 'Flexed Bicep' },
      { native: '😱', name: 'Shocked' },
      { native: '😏', name: 'Smirk' },
      { native: '🤔', name: 'Thinking' },
      { native: '😤', name: 'Triumph' },
      { native: '🫦', name: 'Biting Lip' },
    ],
  },
];

function PokerTab({ onSelect }) {
  return (
    <div className="overflow-y-auto max-h-72 px-3 py-2 space-y-3">
      {POKER_GROUPS.map(group => (
        <div key={group.label}>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-poker-muted mb-1.5">
            {group.label}
          </p>
          <div className="flex flex-wrap gap-1">
            {group.items.map(item => (
              <button
                key={item.native}
                type="button"
                title={item.name}
                onClick={() => onSelect(item.native)}
                style={item.color ? { color: item.color } : undefined}
                className="w-8 h-8 flex items-center justify-center text-xl rounded hover:bg-white/10 transition-colors leading-none select-none"
              >
                {item.native}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Combined picker ────────────────────────────────────────────────────────
function EmojiPanel({ onSelect }) {
  const [tab, setTab] = useState('poker');

  return (
    <div className="bg-[#1a2424] border border-poker-border rounded-xl shadow-2xl w-72 overflow-hidden">
      {/* Tab bar */}
      <div className="flex border-b border-poker-border">
        <button
          type="button"
          onClick={() => setTab('poker')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors ${
            tab === 'poker'
              ? 'text-poker-gold border-b-2 border-poker-gold bg-poker-gold/5'
              : 'text-poker-muted hover:text-white'
          }`}
        >
          <span className="text-base leading-none">🃏</span> Poker
        </button>
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors ${
            tab === 'all'
              ? 'text-poker-gold border-b-2 border-poker-gold bg-poker-gold/5'
              : 'text-poker-muted hover:text-white'
          }`}
        >
          <span className="text-base leading-none">😊</span> All Emojis
        </button>
      </div>

      {/* Content */}
      {tab === 'poker' ? (
        <PokerTab onSelect={onSelect} />
      ) : (
        <div className="emoji-mart-wrap">
          <Picker
            data={data}
            onEmojiSelect={(e) => onSelect(e.native)}
            theme="dark"
            previewPosition="none"
            skinTonePosition="search"
            maxFrequentRows={1}
            perLine={8}
            emojiSize={20}
            emojiButtonSize={28}
          />
        </div>
      )}
    </div>
  );
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function formatHtml(html) {
  let indent = 0;
  const lines = html
    .replace(/></g, '>\n<')
    .split('\n')
    .map(raw => raw.trim())
    .filter(Boolean);
  return lines
    .map(line => {
      const isClose = /^<\//.test(line);
      const isSelfClose = /\/>$/.test(line) || /^<(br|hr|img|input|meta|link)[\s>]/i.test(line);
      if (isClose) indent = Math.max(0, indent - 1);
      const out = '  '.repeat(indent) + line;
      if (!isClose && !isSelfClose && /^<[^!?]/.test(line)) indent++;
      return out;
    })
    .join('\n');
}

function ToolbarBtn({ onClick, active, disabled, title, children }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`p-1.5 rounded transition-colors ${
        active
          ? 'bg-poker-gold/20 text-poker-gold'
          : 'text-poker-muted hover:text-white hover:bg-white/5'
      } disabled:opacity-30 disabled:cursor-not-allowed`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="w-px h-5 bg-poker-border mx-0.5 self-center" />;
}

// ─── Main component ─────────────────────────────────────────────────────────
export default function RichTextEditor({
  value,
  onChange,
  onImageUpload,
  placeholder = 'Write your update here…',
}) {
  const [isHtmlMode, setIsHtmlMode]   = useState(false);
  const [htmlText, setHtmlText]       = useState('');
  const [uploading, setUploading]     = useState(false);
  const [showEmoji, setShowEmoji]     = useState(false);
  const fileInputRef   = useRef();
  const emojiAnchor    = useRef();
  const emojiPickerRef = useRef();

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({ placeholder }),
      Image.configure({ inline: false, allowBase64: false }),
      Link.configure({ openOnClick: false, autolink: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content: value || '',
    onUpdate({ editor }) {
      onChange(editor.getHTML());
    },
  });

  // Sync external resets (e.g., form clear after submit)
  useEffect(() => {
    if (!editor) return;
    if (value !== editor.getHTML() && (value === '' || value === '<p></p>')) {
      editor.commands.setContent('', false);
    }
  }, [value, editor]);

  // Close emoji picker on outside click
  useEffect(() => {
    if (!showEmoji) return;
    const handler = (e) => {
      if (
        emojiPickerRef.current && !emojiPickerRef.current.contains(e.target) &&
        emojiAnchor.current   && !emojiAnchor.current.contains(e.target)
      ) setShowEmoji(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showEmoji]);

  const insertEmoji = (native) => {
    editor.chain().focus().insertContent(native).run();
    setShowEmoji(false);
  };

  const switchToHtml = () => {
    setHtmlText(formatHtml(editor.getHTML()));
    setIsHtmlMode(true);
  };

  const switchToWysiwyg = () => {
    editor.commands.setContent(htmlText, false);
    onChange(htmlText);
    setIsHtmlMode(false);
  };

  const handleHtmlChange = (e) => {
    setHtmlText(e.target.value);
    onChange(e.target.value);
  };

  const handleImageFile = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length || !onImageUpload) return;
    setUploading(true);
    try {
      for (const file of files) {
        const result = await onImageUpload(file);
        editor.chain().focus().setImage({ src: result.url, alt: result.name || '' }).run();
      }
    } catch (err) {
      console.error('Image upload failed:', err);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addLink = () => {
    const previous = editor.getAttributes('link').href || '';
    const url = window.prompt('Enter URL:', previous);
    if (url === null) return;
    if (url === '') editor.chain().focus().unsetLink().run();
    else editor.chain().focus().setLink({ href: url }).run();
  };

  if (!editor) return null;

  const charCount = editor.getText().length;

  return (
    <div className="rte-wrapper rounded-lg border border-poker-border bg-poker-surface overflow-visible focus-within:border-poker-gold/50 transition-colors">
      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-poker-border bg-[rgba(255,255,255,0.02)] rounded-t-lg">
        <ToolbarBtn title="Undo" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>
          <Undo2 className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Redo" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>
          <Redo2 className="w-4 h-4" />
        </ToolbarBtn>
        <Divider />

        <ToolbarBtn title="Heading 1" active={editor.isActive('heading', { level: 1 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
          <Heading1 className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Heading 2" active={editor.isActive('heading', { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          <Heading2 className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Heading 3" active={editor.isActive('heading', { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          <Heading3 className="w-4 h-4" />
        </ToolbarBtn>
        <Divider />

        <ToolbarBtn title="Bold" active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Italic" active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Underline" active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <UnderlineIcon className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Strikethrough" active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}>
          <Strikethrough className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Code" active={editor.isActive('code')}
          onClick={() => editor.chain().focus().toggleCode().run()}>
          <Code className="w-4 h-4" />
        </ToolbarBtn>
        <Divider />

        <ToolbarBtn title="Align Left" active={editor.isActive({ textAlign: 'left' })}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}>
          <AlignLeft className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Align Center" active={editor.isActive({ textAlign: 'center' })}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}>
          <AlignCenter className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Align Right" active={editor.isActive({ textAlign: 'right' })}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}>
          <AlignRight className="w-4 h-4" />
        </ToolbarBtn>
        <Divider />

        <ToolbarBtn title="Bullet List" active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <List className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Ordered List" active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Blockquote" active={editor.isActive('blockquote')}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          <Quote className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn title="Horizontal Rule"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}>
          <Minus className="w-4 h-4" />
        </ToolbarBtn>
        <Divider />

        <ToolbarBtn title="Insert / Edit Link" active={editor.isActive('link')} onClick={addLink}>
          <LinkIcon className="w-4 h-4" />
        </ToolbarBtn>

        {onImageUpload && (
          <>
            <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImageFile} />
            <ToolbarBtn title="Insert Image" disabled={uploading} onClick={() => fileInputRef.current.click()}>
              <ImageIcon className="w-4 h-4" />
            </ToolbarBtn>
          </>
        )}

        {/* Emoji button + floating panel */}
        <div className="relative" ref={emojiAnchor}>
          <ToolbarBtn title="Insert Emoji" active={showEmoji} onClick={() => setShowEmoji(v => !v)}>
            <Smile className="w-4 h-4" />
          </ToolbarBtn>

          {showEmoji && (
            <div
              ref={emojiPickerRef}
              className="absolute z-50 top-full mt-1 right-0"
              onMouseDown={e => e.preventDefault()}
            >
              <EmojiPanel onSelect={insertEmoji} />
            </div>
          )}
        </div>

        <span className="flex-1" />

        <ToolbarBtn
          title={isHtmlMode ? 'Switch to Visual Editor' : 'View / Edit HTML Source'}
          active={isHtmlMode}
          onClick={isHtmlMode ? switchToWysiwyg : switchToHtml}
        >
          {isHtmlMode ? <Eye className="w-4 h-4" /> : <FileCode className="w-4 h-4" />}
        </ToolbarBtn>
      </div>

      {/* ── Editor body ── */}
      {isHtmlMode ? (
        <div className="flex flex-col">
          <div className="flex items-center justify-between px-3 py-1.5 bg-poker-surface/60 border-b border-poker-border/50">
            <span className="text-[10px] text-poker-muted uppercase tracking-wider font-semibold">HTML Source</span>
            <button type="button" onClick={() => setHtmlText(formatHtml(htmlText))}
              className="text-[10px] text-poker-gold hover:text-poker-amber transition-colors">
              Format HTML
            </button>
          </div>
          <textarea
            value={htmlText}
            onChange={handleHtmlChange}
            spellCheck={false}
            rows={12}
            className="w-full bg-[#0a1010] text-green-300 font-mono text-xs px-4 py-3 resize-y outline-none leading-relaxed"
          />
        </div>
      ) : (
        <EditorContent editor={editor} className="rte-content" />
      )}

      {/* ── Footer ── */}
      <div className="flex items-center justify-between px-3 py-1.5 border-t border-poker-border/50 bg-[rgba(255,255,255,0.01)]">
        <span className="text-[10px] text-poker-muted">
          {isHtmlMode ? 'Editing HTML source — click the eye icon to return to visual editor' : 'Rich text editor'}
        </span>
        <span className="text-[10px] text-poker-muted">{charCount} chars</span>
      </div>
    </div>
  );
}
