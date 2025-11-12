import React, { useState, useMemo, useRef } from 'react';
import { analyzeSocialProfile, AnalysisReport, AnalysisSection, fileToBase64 } from './services/geminiService';
import { Spinner } from './components/common/Spinner';
import { AttachmentIcon } from './components/icons/AttachmentIcon';

// A simple component to render markdown-formatted text to styled HTML.
const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  const htmlContent = useMemo(() => {
    if (!content) return '';

    const lines = content.split('\n');
    let html = '';
    let inList = false;

    for (const line of lines) {
      let processedLine = line
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-indigo-300">$1</strong>');
      
      const isListItem = processedLine.trim().startsWith('* ') || processedLine.trim().startsWith('- ');

      if (isListItem && !inList) {
        html += '<ul class="list-disc list-inside space-y-2">';
        inList = true;
      } else if (!isListItem && inList) {
        html += '</ul>';
        inList = false;
      }
      
      if (processedLine.startsWith('## ')) {
        html += `<h2 class="text-xl font-bold mt-6 mb-2 pb-1 border-b border-gray-600 text-gray-100">${processedLine.substring(3)}</h2>`;
      } else if (processedLine.startsWith('# ')) {
        html += `<h1 class="text-2xl font-bold mt-8 mb-4 text-white">${processedLine.substring(2)}</h1>`;
      } else if (isListItem) {
        html += `<li>${processedLine.trim().substring(2)}</li>`;
      } else if (processedLine.trim() !== '') {
        html += `<p class="mb-2 leading-relaxed">${processedLine}</p>`;
      }
    }

    if (inList) {
      html += '</ul>';
    }

    return html;
  }, [content]);

  return <div className="text-gray-300 prose prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: htmlContent }} />;
};


const SectionDisplay: React.FC<{ section: AnalysisSection }> = ({ section }) => {
  return (
    <div className="mb-8 bg-gray-800/50 rounded-lg shadow-xl p-6 md:p-8 transition-all duration-300 hover:shadow-indigo-500/20 hover:ring-1 hover:ring-indigo-500/30">
        <h2 className="text-2xl font-bold mb-4 pb-3 border-b border-gray-600 text-gray-100">{section.title}</h2>
        <MarkdownRenderer content={section.content} />
    </div>
  );
};


const SocialAnalyzer: React.FC = () => {
  const [url, setUrl] = useState<string>('');
  const [screenshots, setScreenshots] = useState<{ file: File; base64: string }[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisReport | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_FILES = 5;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      if (screenshots.length + files.length > MAX_FILES) {
        setError(`You can attach a maximum of ${MAX_FILES} files.`);
        return;
      }

      const newFiles = Array.from(files);
      const processedFiles = [];

      for (const file of newFiles) {
        if (file.size > 4 * 1024 * 1024) { // 4MB limit for inline data
          setError(`File "${file.name}" exceeds 4MB and was not added.`);
          continue; // Skip this file but process others
        }
        try {
          const base64 = await fileToBase64(file);
          processedFiles.push({ file, base64 });
        } catch (err) {
          setError(`Failed to read file: ${file.name}`);
        }
      }
      
      setError(null);
      setScreenshots(prev => [...prev, ...processedFiles]);
    }
  };

  const handleAnalyze = async () => {
    if (!url || !url.startsWith('http')) {
      setError('Please enter a valid social media profile URL (e.g., https://...).');
      return;
    }
    setIsLoading(true);
    setError(null);
    setAnalysis(null);
    try {
      const screenshotsData = screenshots.map(s => ({
        base64DataUrl: s.base64,
        mimeType: s.file.type,
      }));
      
      const result = await analyzeSocialProfile(url, screenshotsData.length > 0 ? screenshotsData : undefined);
      setAnalysis(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };
  
  const removeScreenshot = (indexToRemove: number) => {
    setScreenshots(prev => prev.filter((_, index) => index !== indexToRemove));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-gray-800/50 rounded-lg shadow-xl p-6 md:p-8">
        <div className="flex flex-col sm:flex-row gap-4">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Enter social media profile URL..."
            className="flex-grow p-3 bg-gray-700 border-2 border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-300"
            disabled={isLoading}
          />
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/png, image/jpeg, image/webp"
            className="hidden"
            disabled={isLoading}
            multiple
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading || screenshots.length >= MAX_FILES}
            className="p-3 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-700/50 disabled:cursor-not-allowed text-white rounded-md transition duration-300 flex items-center justify-center"
            aria-label="Attach screenshots"
          >
            <AttachmentIcon />
          </button>
          <button
            onClick={handleAnalyze}
            disabled={isLoading || !url}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-900/50 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-md transition duration-300 flex items-center justify-center gap-2"
          >
            {isLoading ? <Spinner /> : 'Analyze'}
          </button>
        </div>
        {screenshots.length > 0 && (
          <div className="mt-4 space-y-2">
            {screenshots.map((item, index) => (
              <div key={index} className="flex items-center justify-between bg-gray-700/50 p-2 rounded-md animate-fade-in">
                <span className="text-gray-300 text-sm truncate pl-2">
                  {item.file.name}
                </span>
                <button
                  onClick={() => removeScreenshot(index)}
                  disabled={isLoading}
                  className="text-gray-400 hover:text-white text-xl font-bold p-1 leading-none"
                  aria-label={`Remove ${item.file.name}`}
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8">
        {error && <div className="p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-md">{error}</div>}
        
        <div className="min-h-[20rem]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 bg-gray-800/50 rounded-lg shadow-xl p-8">
              <Spinner />
              <p className="mt-4">Analyzing profile and generating report...</p>
              <p className="text-sm text-gray-500">This might take a moment.</p>
            </div>
          ) : analysis ? (
             <div>
              {analysis.sections.map((section, index) => (
                <SectionDisplay key={index} section={section} />
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500 bg-gray-800/50 rounded-lg shadow-xl p-8 min-h-[20rem]">
              <p>Your analysis report will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 font-sans">
      <div className="container mx-auto p-4 md:p-8">
        <header className="text-center mb-8 md:mb-12">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-gradient-to-r from-purple-400 via-indigo-400 to-cyan-400 text-transparent bg-clip-text">
            Social Media Competitor Analysis
          </h1>
          <p className="mt-4 text-lg text-gray-400 max-w-2xl mx-auto">
            Enter a social media profile URL to generate an in-depth competitor analysis report.
          </p>
        </header>

        <main>
          <SocialAnalyzer />
        </main>
        
        <footer className="text-center mt-12 text-gray-500 text-sm">
          <p>Powered by Google Gemini</p>
        </footer>
      </div>
    </div>
  );
};

export default App;
