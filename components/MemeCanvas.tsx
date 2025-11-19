import React from 'react';

interface MemeCanvasProps {
  imageUrl: string;
  topText: string;
  bottomText: string;
}

export const MemeCanvas: React.FC<MemeCanvasProps> = ({ imageUrl, topText, bottomText }) => {
  return (
    <div className="relative w-full max-w-2xl mx-auto overflow-hidden rounded-lg shadow-2xl bg-slate-900 aspect-square md:aspect-auto">
      {/* Background Image */}
      <img 
        src={imageUrl} 
        alt="Meme Background" 
        className="object-contain w-full h-full max-h-[600px] mx-auto"
      />
      
      {/* Text Overlays - Using standard Impact font style for memes */}
      <div className="absolute inset-0 flex flex-col justify-between p-4 pointer-events-none">
        <h2 className="text-3xl md:text-5xl font-black text-center text-white uppercase tracking-wide stroke-text break-words leading-tight drop-shadow-[0_4px_4px_rgba(0,0,0,0.8)]">
          <span style={{ textShadow: '2px 2px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000' }}>
            {topText}
          </span>
        </h2>
        <h2 className="text-3xl md:text-5xl font-black text-center text-white uppercase tracking-wide stroke-text break-words leading-tight drop-shadow-[0_4px_4px_rgba(0,0,0,0.8)]">
          <span style={{ textShadow: '2px 2px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000' }}>
            {bottomText}
          </span>
        </h2>
      </div>
    </div>
  );
};