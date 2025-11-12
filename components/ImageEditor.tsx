import React, { useState, useRef } from 'react';
import { editImage, fileToBase64 } from '../services/geminiService';
import { Spinner } from './common/Spinner';

const ImageDisplay: React.FC<{ src: string | null; label: string; isLoading?: boolean }> = ({ src, label, isLoading = false }) => (
  <div className="w-full">
    <h3 className="text-center text-lg font-semibold text-gray-300 mb-2">{label}</h3>
    <div className="w-full aspect-square bg-gray-800 rounded-lg flex items-center justify-center border-2 border-dashed border-gray-600 overflow-hidden">
      {isLoading ? (
        <div className="text-center text-gray-400">
          <Spinner />
          <p className="mt-2">Applying edits...</p>
        </div>
      ) : src ? (
        <img src={src} alt={label} className="object-contain w-full h-full" />
      ) : (
        <div className="text-center text-gray-500 p-4">
          <p>{label === 'Original' ? 'Upload an image to start' : 'Edited image will appear here'}</p>
        </div>
      )}
    </div>
  </div>
);

const ImageEditor: React.FC = () => {
  const [prompt, setPrompt] = useState<string>('');
  const [originalImage, setOriginalImage] = useState<{ file: File; base64: string } | null>(null);
  const [editedImage, setEditedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) { // 4MB limit for inline data
        setError("File size exceeds 4MB. Please choose a smaller image.");
        return;
      }
      try {
        setError(null);
        setEditedImage(null);
        const base64 = await fileToBase64(file);
        setOriginalImage({ file, base64 });
      } catch (err) {
        setError("Failed to read the image file.");
      }
    }
  };

  const handleEdit = async () => {
    if (!prompt) {
      setError('Please enter a prompt to describe your edit.');
      return;
    }
    if (!originalImage) {
      setError('Please upload an image to edit.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setEditedImage(null);
    try {
      const imageUrl = await editImage(prompt, originalImage.base64, originalImage.file.type);
      setEditedImage(imageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto bg-gray-800/50 rounded-lg shadow-xl p-6 md:p-8">
      <div className="flex flex-col gap-6 mb-8">
        <div className="flex flex-col sm:flex-row gap-4 items-center">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full sm:w-auto bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-6 rounded-md transition duration-300 text-center"
          >
            {originalImage ? 'Change Image' : 'Upload Image'}
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/png, image/jpeg, image/webp"
            className="hidden"
          />
          {originalImage && <span className="text-gray-400 text-sm truncate">{originalImage.file.name}</span>}
        </div>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g., Add a retro filter, make it look like a watercolor painting..."
          className="w-full p-4 bg-gray-700 border-2 border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-300 resize-none h-24"
          disabled={isLoading}
        />
        <button
          onClick={handleEdit}
          disabled={isLoading || !prompt || !originalImage}
          className="w-full md:w-auto self-center bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-900/50 disabled:cursor-not-allowed text-white font-bold py-3 px-8 rounded-md transition duration-300 flex items-center justify-center gap-2"
        >
          {isLoading ? <Spinner /> : 'Apply Edit'}
        </button>
      </div>

      {error && <div className="mb-6 p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-md">{error}</div>}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <ImageDisplay src={originalImage?.base64 || null} label="Original" />
        <ImageDisplay src={editedImage} label="Edited" isLoading={isLoading} />
      </div>
    </div>
  );
};

export default ImageEditor;