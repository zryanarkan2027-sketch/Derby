import { useState } from 'react';
import { Share2, Check } from 'lucide-react';

interface ShareMatchButtonProps {
  title: string;
}

export default function ShareMatchButton({ title }: ShareMatchButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareText =
      'ئێستا بینەری ' + title + ' بە بە کوالێتی بەرز لە Derby:\n' + shareUrl;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Derby - ' + title,
          text: 'ئێستا بینەری ' + title + ' بە بە کوالێتی بەرز لە Derby:',
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard if user cancels or share fails
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className="flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold bg-[#C6F432] hover:bg-[#d4ff4d] text-black transition-all shadow-md cursor-pointer"
    >
      {copied ? (
        <>
          <Check className="w-4 h-4" />
          لینکەکە کۆپی کرا! بینێرە بۆ هاوڕێکانت
        </>
      ) : (
        <>
          <Share2 className="w-4 h-4" />
          ناردنی یارییەکە بۆ هاوڕێکانت
        </>
      )}
    </button>
  );
}

