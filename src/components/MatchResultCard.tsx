import { useState, type ReactNode } from 'react';
import { Download, Sparkles, Check } from 'lucide-react';

interface MatchResultCardProps {
  homeName: string;
  awayName: string;
  homeLogo?: ReactNode;
  awayLogo?: ReactNode;
  homeScore?: number | string;
  awayScore?: number | string;
  statusLabel?: string;
}

export default function MatchResultCard({
  homeName,
  awayName,
  homeLogo,
  awayLogo,
  homeScore,
  awayScore,
  statusLabel,
}: MatchResultCardProps) {
  const [downloaded, setDownloaded] = useState(false);

  const hasScore =
    homeScore !== undefined &&
    homeScore !== null &&
    homeScore !== '' &&
    awayScore !== undefined &&
    awayScore !== null &&
    awayScore !== '';

  const downloadCardImage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.5, '#090D16');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Pitch subtle border
    ctx.strokeStyle = 'rgba(198, 244, 50, 0.25)';
    ctx.lineWidth = 6;
    ctx.strokeRect(50, 50, 980, 980);

    // Center circle decoration
    ctx.beginPath();
    ctx.arc(540, 540, 160, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(198, 244, 50, 0.08)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Top Derby Brand Badge
    ctx.fillStyle = '#C6F432';
    ctx.beginPath();
    ctx.roundRect(410, 110, 260, 64, 32);
    ctx.fill();

    ctx.fillStyle = '#090D16';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DERBY LIVE', 540, 154);

    // Status label (e.g., ئەنجامی کۆتایی or یاری ئەمڕۆ)
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText(statusLabel || (hasScore ? 'ئەنجامی کۆتایی یاری' : 'ڕووماڵی تایبەتی یاری'), 540, 260);

    // Home Team Name
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(homeName, 270, 500);

    // Away Team Name
    ctx.fillText(awayName, 810, 500);

    // Score or VS in center
    ctx.fillStyle = '#C6F432';
    ctx.font = 'bold 96px sans-serif';
    if (hasScore) {
      ctx.fillText(String(homeScore) + '  -  ' + String(awayScore), 540, 520);
    } else {
      ctx.fillText('VS', 540, 520);
    }

    // Bottom Website Link Watermark
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(240, 880, 600, 70, 20);
    ctx.fill();

    ctx.fillStyle = '#C6F432';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('derby-gamma.vercel.app', 540, 926);

    const link = document.createElement('a');
    link.download = 'Derby-' + homeName + '-vs-' + awayName + '.png';
    link.href = canvas.toDataURL('image/png');
    link.click();

    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  return (
    <div className="glass-card border border-white/10 rounded-xl p-4 mb-4 bg-gradient-to-br from-bg-800/90 via-bg-900 to-bg-800/90">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#C6F432]" />
          <span className="text-sm font-bold text-white">کارتی یاری بۆ ستۆری</span>
        </div>
        <span className="text-[11px] font-bold text-[#C6F432] bg-[#C6F432]/10 px-2.5 py-0.5 rounded-full">
          DERBY
        </span>
      </div>

      {/* Preview Box */}
      <div className="relative overflow-hidden rounded-xl border border-[#C6F432]/20 bg-bg-900 p-4 mb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
            {homeLogo}
            <span className="text-white font-bold text-xs sm:text-sm truncate max-w-full">
              {homeName}
            </span>
          </div>

          <div className="flex flex-col items-center shrink-0 px-3">
            {hasScore ? (
              <span dir="ltr" className="text-2xl sm:text-3xl font-black text-[#C6F432] tracking-wider">
                {homeScore} - {awayScore}
              </span>
            ) : (
              <span className="text-lg sm:text-xl font-black text-[#C6F432]">VS</span>
            )}
            <span className="text-[10px] text-slatey-400 mt-0.5">
              {statusLabel || (hasScore ? 'ئەنجامی کۆتایی' : 'پەخشی ڕاستەوخۆ')}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
            {awayLogo}
            <span className="text-white font-bold text-xs sm:text-sm truncate max-w-full">
              {awayName}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={downloadCardImage}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold bg-bg-700 hover:bg-[#C6F432] text-white hover:text-black border border-white/10 hover:border-[#C6F432] transition-all cursor-pointer"
      >
        {downloaded ? (
          <>
            <Check className="w-4 h-4" />
            وێنەکە داگیرا! ئێستا لە ستۆری دایبنێ
          </>
        ) : (
          <>
            <Download className="w-4 h-4" />
            داگرتنی وێنەی کارتەکە بۆ سناپچات و ئینستاگرام
          </>
        )}
      </button>
    </div>
  );
}

