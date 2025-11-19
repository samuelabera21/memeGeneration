import React, { useState, useRef } from 'react';
import { Upload, Wand2, Image as ImageIcon, Download, Trash2, Palette, Edit, Type as TypeIcon } from 'lucide-react';
import { MemeCanvas } from './components/MemeCanvas';
import { Button } from './components/Button';
import { generateMemeCaptions, editMemeImage, fileToGenerativePart, urlToGenerativePart } from './services/geminiService';
import { MemeState, EditorMode } from './types';

// Pre-defined simple templates
const TEMPLATES = [
  "https://picsum.photos/id/1025/800/800", // Pug
  "https://picsum.photos/id/1062/800/800", // Dog wrapped
  "https://picsum.photos/id/1074/800/800", // Lion
  "https://picsum.photos/id/433/800/800", // Bear
  "https://picsum.photos/id/659/800/800", // Husky
  "https://picsum.photos/id/237/800/800", // Dog
];

const App: React.FC = () => {
  const [state, setState] = useState<MemeState>({
    imageUrl: null,
    topText: "",
    bottomText: "",
    isGenerating: false,
    isEditing: false,
    generatedCaptions: [],
    error: null,
  });

  const [mode, setMode] = useState<EditorMode>(EditorMode.CAPTION);
  const [editPrompt, setEditPrompt] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  // Handlers
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const base64 = await fileToGenerativePart(file);
      setState(prev => ({ ...prev, imageUrl: `data:${file.type};base64,${base64}`, generatedCaptions: [], error: null }));
    } catch (e) {
      setState(prev => ({ ...prev, error: "Failed to load image" }));
    }
  };

  const handleTemplateSelect = async (url: string) => {
    try {
      // We convert to base64 immediately so the "Edit" feature works consistently
      const base64 = await urlToGenerativePart(url);
      setState(prev => ({ ...prev, imageUrl: `data:image/jpeg;base64,${base64}`, generatedCaptions: [], error: null }));
    } catch (e) {
      setState(prev => ({ ...prev, error: "Failed to load template" }));
    }
  };

  const handleGenerateCaptions = async () => {
    if (!state.imageUrl) return;

    setState(prev => ({ ...prev, isGenerating: true, error: null }));
    try {
      const base64Data = state.imageUrl.split(',')[1];
      const captions = await generateMemeCaptions(base64Data);
      setState(prev => ({ ...prev, generatedCaptions: captions, isGenerating: false }));
    } catch (error) {
      setState(prev => ({ ...prev, isGenerating: false, error: (error as Error).message }));
    }
  };

  const handleMagicEdit = async () => {
    if (!state.imageUrl || !editPrompt.trim()) return;

    setState(prev => ({ ...prev, isEditing: true, error: null }));
    try {
      const base64Data = state.imageUrl.split(',')[1];
      const newImageUrl = await editMemeImage(base64Data, editPrompt);
      setState(prev => ({ 
        ...prev, 
        imageUrl: newImageUrl, 
        isEditing: false,
        generatedCaptions: [] // Clear captions as context might have changed
      }));
      setEditPrompt(""); // Clear prompt on success
    } catch (error) {
      setState(prev => ({ ...prev, isEditing: false, error: (error as Error).message }));
    }
  };

  const handleDownload = async () => {
    if (!state.imageUrl) return;
    
    setIsDownloading(true);
    
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');

      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = state.imageUrl;

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      canvas.width = img.width;
      canvas.height = img.height;

      // Draw image
      ctx.drawImage(img, 0, 0);

      // Configure text
      const fontSize = Math.floor(canvas.width / 10);
      // Using standard meme font impact if available, otherwise generic sans-serif bold
      ctx.font = `900 ${fontSize}px Impact, sans-serif`; 
      ctx.fillStyle = 'white';
      ctx.strokeStyle = 'black';
      ctx.lineWidth = Math.floor(fontSize / 8);
      ctx.lineJoin = 'round';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      const maxWidth = canvas.width * 0.95;
      const lineHeight = fontSize * 1.1;
      const x = canvas.width / 2;

      // Helper for wrapping text
      const wrapText = (text: string) => {
        if (!text) return [];
        const words = text.toUpperCase().split(' ');
        const lines = [];
        let currentLine = words[0];

        for (let i = 1; i < words.length; i++) {
            const word = words[i];
            const width = ctx.measureText(currentLine + " " + word).width;
            if (width < maxWidth) {
                currentLine += " " + word;
            } else {
                lines.push(currentLine);
                currentLine = word;
            }
        }
        lines.push(currentLine);
        return lines;
      };

      // Draw Top Text
      if (state.topText) {
        const lines = wrapText(state.topText);
        let y = canvas.height * 0.02; // 2% padding from top
        lines.forEach(line => {
          ctx.strokeText(line, x, y);
          ctx.fillText(line, x, y);
          y += lineHeight;
        });
      }

      // Draw Bottom Text
      if (state.bottomText) {
        const lines = wrapText(state.bottomText);
        ctx.textBaseline = 'bottom';
        let y = canvas.height - (canvas.height * 0.02); // 2% padding from bottom
        // Reverse loop to draw from bottom up
        for (let i = lines.length - 1; i >= 0; i--) {
          ctx.strokeText(lines[i], x, y);
          ctx.fillText(lines[i], x, y);
          y -= lineHeight;
        }
      }

      // Download
      const link = document.createElement('a');
      link.download = `meme-gen-ai-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
    } catch (error) {
      console.error(error);
      setState(prev => ({ ...prev, error: "Failed to download image" }));
    } finally {
      setIsDownloading(false);
    }
  };

  const applyCaption = (caption: string) => {
    // Simple heuristic to split caption into top/bottom
    const words = caption.split(' ');
    const half = Math.ceil(words.length / 2);
    
    if (words.length <= 5) {
       // Short caption, put it all at bottom
       setState(prev => ({ ...prev, topText: "", bottomText: caption }));
    } else {
      setState(prev => ({
        ...prev,
        topText: words.slice(0, half).join(' '),
        bottomText: words.slice(half).join(' ')
      }));
    }
  };

  const resetCanvas = () => {
    setState({
      imageUrl: null,
      topText: "",
      bottomText: "",
      isGenerating: false,
      isEditing: false,
      generatedCaptions: [],
      error: null,
    });
    setEditPrompt("");
  };

  // Render Helpers
  const renderUploader = () => (
    <div className="flex flex-col items-center justify-center w-full min-h-[400px] p-8 border-2 border-dashed border-slate-700 rounded-2xl bg-slate-800/50 hover:bg-slate-800/80 transition-all">
      <div className="w-20 h-20 mb-4 rounded-full bg-slate-700 flex items-center justify-center text-blue-400">
        <Upload size={32} />
      </div>
      <h3 className="text-xl font-bold text-white mb-2">Upload an Image</h3>
      <p className="text-slate-400 mb-6 text-center max-w-md">
        Drag and drop your image here, or click to select files to start creating.
      </p>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="image/*"
        className="hidden"
      />
      <Button onClick={() => fileInputRef.current?.click()} icon={<ImageIcon size={18} />}>
        Select File
      </Button>

      <div className="mt-10 w-full">
        <div className="flex items-center gap-4 mb-4">
          <div className="h-px bg-slate-700 flex-1"></div>
          <span className="text-slate-500 text-sm font-medium uppercase">Or choose a template</span>
          <div className="h-px bg-slate-700 flex-1"></div>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {TEMPLATES.map((url, idx) => (
            <button 
              key={idx}
              onClick={() => handleTemplateSelect(url)}
              className="aspect-square rounded-lg overflow-hidden border border-slate-700 hover:border-blue-500 hover:ring-2 hover:ring-blue-500/50 transition-all"
            >
              <img src={url} alt="Template" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-950/80 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-tr from-purple-500 to-blue-500 rounded-lg flex items-center justify-center text-white font-bold">M</div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              MemeGen AI
            </h1>
          </div>
          {state.imageUrl && (
            <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={resetCanvas} icon={<Trash2 size={16} />} className="text-xs h-8">
                Start Over
                </Button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {!state.imageUrl ? (
          renderUploader()
        ) : (
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Left Column: Canvas */}
            <div className="w-full lg:w-2/3 flex flex-col gap-4">
               <MemeCanvas 
                 imageUrl={state.imageUrl} 
                 topText={state.topText} 
                 bottomText={state.bottomText} 
               />
               <div className="flex justify-between items-center text-sm text-slate-500">
                 <span>Preview Mode</span>
                 <Button 
                    variant="primary" 
                    onClick={handleDownload} 
                    isLoading={isDownloading}
                    icon={<Download size={18} />}
                 >
                    Download Meme
                 </Button>
               </div>
            </div>

            {/* Right Column: Tools */}
            <div className="w-full lg:w-1/3 flex flex-col gap-6">
              
              {/* Mode Switcher */}
              <div className="bg-slate-900 p-1 rounded-xl flex border border-slate-800">
                <button
                  onClick={() => setMode(EditorMode.CAPTION)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
                    mode === EditorMode.CAPTION 
                      ? 'bg-slate-800 text-white shadow-sm' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <TypeIcon size={16} />
                  Caption
                </button>
                <button
                  onClick={() => setMode(EditorMode.EDIT)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
                    mode === EditorMode.EDIT 
                      ? 'bg-slate-800 text-white shadow-sm' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Edit size={16} />
                  Magic Edit
                </button>
              </div>

              <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-xl">
                
                {mode === EditorMode.CAPTION ? (
                  /* Caption Mode Tools */
                  <div className="flex flex-col gap-5">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                          <Wand2 className="text-purple-400" size={20} />
                          Magic Caption
                        </h2>
                      </div>
                      <p className="text-sm text-slate-400 mb-4">
                        Let AI analyze your image and suggest funny captions.
                      </p>
                      <Button 
                        variant="magic" 
                        className="w-full" 
                        onClick={handleGenerateCaptions}
                        isLoading={state.isGenerating}
                        icon={<Wand2 size={18} />}
                      >
                        Generate Funny Ideas
                      </Button>
                    </div>

                    {state.generatedCaptions.length > 0 && (
                      <div className="space-y-2 animate-in fade-in slide-in-from-top-4 duration-500">
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Suggestions</p>
                        <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                          {state.generatedCaptions.map((caption, i) => (
                            <button
                              key={i}
                              onClick={() => applyCaption(caption)}
                              className="text-left p-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors text-sm"
                            >
                              "{caption}"
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="h-px bg-slate-800 my-2" />

                    <div className="space-y-4">
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Manual Text</p>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Top Text</label>
                        <input
                          type="text"
                          value={state.topText}
                          onChange={(e) => setState({...state, topText: e.target.value})}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                          placeholder="TOP TEXT"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Bottom Text</label>
                        <input
                          type="text"
                          value={state.bottomText}
                          onChange={(e) => setState({...state, bottomText: e.target.value})}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                          placeholder="BOTTOM TEXT"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Edit Mode Tools */
                  <div className="flex flex-col gap-5">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                          <Palette className="text-pink-400" size={20} />
                          Magic Edit
                        </h2>
                      </div>
                      <p className="text-sm text-slate-400 mb-4">
                        Describe how you want to change the image. e.g., "Add a retro filter", "Make it look like a painting", "Add a cat in the background".
                      </p>
                      
                      <textarea
                        value={editPrompt}
                        onChange={(e) => setEditPrompt(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-pink-500 focus:border-transparent outline-none transition-all min-h-[100px] mb-4 resize-none"
                        placeholder="Type your edit instructions here..."
                      />

                      <Button 
                        variant="magic" 
                        className="w-full bg-gradient-to-r from-pink-600 to-orange-500 hover:from-pink-500 hover:to-orange-400 focus:ring-pink-500" 
                        onClick={handleMagicEdit}
                        isLoading={state.isEditing}
                        disabled={!editPrompt.trim()}
                        icon={<Palette size={18} />}
                      >
                        Transform Image
                      </Button>
                    </div>
                    
                    <div className="bg-blue-900/20 border border-blue-900/50 rounded-lg p-3 text-xs text-blue-200">
                      <p><strong>Note:</strong> Editing will replace the current background image. Your text captions will remain.</p>
                    </div>
                  </div>
                )}
              </div>

              {state.error && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 text-sm">
                  <strong className="block mb-1 text-red-400">Error</strong>
                  {state.error}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;