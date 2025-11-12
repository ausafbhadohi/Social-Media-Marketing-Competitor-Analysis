import React, { useState } from 'react';
import { generateImage } from '../services/geminiService';
import { Spinner } from './common/Spinner';

const ImageGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState<string>('');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt) {
      setError('Please enter a prompt.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setGeneratedImage(null);
    try {
      const imageUrl = await generateImage(prompt);
      setGeneratedImage(imageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto bg-gray-800/50 rounded-lg shadow-xl p-6 md:p-8">
      <div className="flex flex-col gap-6">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g., A photorealistic image of a majestic lion wearing a crown, sitting on a throne in a jungle."
          className="w-full p-4 bg-gray-700 border-2 border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-300 resize-none h-28"
          disabled={isLoading}
        />
        <button
          onClick={handleGenerate}
          disabled={isLoading || !prompt}
          className="w-full md:w-auto self-center bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-900/50 disabled:cursor-not-allowed text-white font-bold py-3 px-8 rounded-md transition duration-300 flex items-center justify-center gap-2"
        >
          {isLoading ? <Spinner /> : 'Generate Image'}
        </button>
      </div>

      {error && <div className="mt-6 p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-md">{error}</div>}

      <div className="mt-8">
        <div className="w-full aspect-square bg-gray-800 rounded-lg flex items-center justify-center border-2 border-dashed border-gray-600 overflow-hidden">
          {isLoading ? (
            <div className="text-center text-gray-400">
              <Spinner />
              <p className="mt-2">Generating your masterpiece...</p>
            </div>
          ) : generatedImage ? (
            <img src={generatedImage} alt="Generated" className="object-contain w-full h-full" />
          ) : (
            <div className="text-center text-gray-500 p-4">
              <p>Your generated image will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ImageGenerator;