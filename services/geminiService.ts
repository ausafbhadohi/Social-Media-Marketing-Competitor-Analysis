import { GoogleGenAI, Modality, Type } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export interface AnalysisSection {
  title: string;
  content: string; // Markdown content
}

export interface AnalysisReport {
  sections: AnalysisSection[];
}

/**
 * Generates an image based on a text prompt.
 * @param prompt The text prompt for image generation.
 * @returns A promise that resolves with the data URL of the generated image.
 */
export const generateImage = async (prompt: string): Promise<string> => {
  try {
    const response = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: prompt,
      config: {
        numberOfImages: 1,
        outputMimeType: 'image/jpeg',
        aspectRatio: '1:1',
      },
    });

    const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
    const imageUrl = `data:image/jpeg;base64,${base64ImageBytes}`;
    return imageUrl;
  } catch (error) {
    console.error("Error generating image:", error);
    // Return a placeholder or a more specific error message if needed
    throw new Error("Failed to generate a visualization for the report.");
  }
};

/**
 * Generates a competitor analysis report for a given social media profile URL.
 * @param profileUrl The URL of the social media profile to analyze.
 * @param screenshots Optional array of screenshots for visual context.
 * @returns A structured report with text analysis.
 */
export const analyzeSocialProfile = async (
  profileUrl: string,
  screenshots?: { base64DataUrl: string; mimeType: string }[]
): Promise<AnalysisReport> => {
  const model = 'gemini-2.5-pro';
  
  const prompt = `
    Act as a professional social media analyst. Your task is to perform a detailed competitor analysis of the social media profile found at the following URL: ${profileUrl}.
    
    ${screenshots && screenshots.length > 0 ? 'One or more screenshots of the profile have been attached. Use them for crucial visual context, such as the grid layout, bio, and follower counts, especially if direct browsing is limited. Analyze all provided images to get a comprehensive view.' : ''}

    IMPORTANT: You must base your entire analysis STRICTLY on the publicly available information found by browsing the provided URL ${screenshots && screenshots.length > 0 ? 'and analyzing the attached screenshots' : ''}. Do not invent or infer data that is not present.
    
    Present your findings as a report in Markdown format. The report must contain the following sections, each starting with a '##' header on a new line:

    - **Profile Summary**: Briefly describe the profile, its bio, and its stated purpose. Note the number of followers, following, and posts if visible.
    - **Content Strategy**:
        - **Main Content Themes**: What are the 2-3 primary topics or pillars of their content?
        - **Post Formats**: What is the mix of post formats they use (e.g., Reels, single images, carousels, Stories)? Provide an estimated percentage for each if possible based on recent posts.
        - **Posting Frequency**: Based on their recent posts, estimate how often they post (e.g., daily, 3-4 times a week).
        - **Visual Aesthetics**: Describe the overall look and feel of their feed (e.g., color palette, filter usage, professional vs. user-generated content).
        - **Tone of Voice**: Describe the language and personality they use in their captions (e.g., professional, witty, inspirational, casual).
    - **Engagement Metrics**: Analyze the visible engagement on their recent posts (e.g., the last 9-12 posts). Provide an estimated average for likes and comments per post. If like counts are hidden, describe the general comment volume and sentiment. Note that share counts are typically not public, so acknowledge this and focus on likes and comments.
    - **Target Audience**: Based on the content and engagement, describe the likely target audience (e.g., demographics, interests, pain points).
    - **Strengths**: What are the 3-5 key strengths of this profile's strategy?
    - **Weaknesses & Opportunities**: What are 3-5 potential weaknesses or areas for improvement? What opportunities could they be missing?
    - **Actionable Recommendations**: Provide 3 concrete, actionable recommendations for a competitor looking to outperform this profile.
  `;

  const parts: any[] = [{ text: prompt }];

  if (screenshots && screenshots.length > 0) {
    for (const screenshot of screenshots) {
      const base64ImageData = screenshot.base64DataUrl.split(',')[1];
      if (!base64ImageData) {
        console.warn("Skipping an invalid base64 data URL for a screenshot.");
        continue;
      }
      parts.push({
        inlineData: {
          data: base64ImageData,
          mimeType: screenshot.mimeType,
        },
      });
    }
  }

  try {
    // Step 1: Get the text analysis using Google Search grounding
    const textResponse = await ai.models.generateContent({
      model: model,
      contents: { parts },
      config: {
        tools: [{ googleSearch: {} }],
      },
    });
    
    const markdownText = textResponse.text;
    
    // Step 2: Parse the markdown response into sections
    const sections: AnalysisSection[] = [];
    // Regex to find headers (## Title) and capture the content until the next header or end of string.
    const regex = /##\s*(.*?)\n([\s\S]*?)(?=\n##\s*|$)/g;
    let match;

    while ((match = regex.exec(markdownText)) !== null) {
      const title = match[1].trim();
      const content = match[2].trim();
      if (title && content) {
        sections.push({ title, content });
      }
    }

    // If parsing fails but we have text, return it as a single section to avoid a blank screen.
    if (sections.length === 0 && markdownText.trim().length > 0) {
      return {
        sections: [{ title: "Analysis Report", content: markdownText }],
      };
    }

    if (sections.length === 0) {
      throw new Error("The model returned an empty or invalid analysis.");
    }

    return { sections };

  } catch (error) {
    console.error("Error analyzing social profile:", error);
    throw new Error("Failed to analyze the profile. Please check the console for details.");
  }
};

// FIX: Add fileToBase64 to convert file to base64 data URL for image editing.
/**
 * Converts a File object to a base64-encoded data URL.
 * @param file The file to convert.
 * @returns A promise that resolves with the data URL.
 */
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as a data URL.'));
      }
    };
    reader.onerror = (error) => reject(error);
  });
};

// FIX: Add editImage function to allow editing images with a prompt.
/**
 * Edits an image based on a text prompt.
 * @param prompt The text prompt describing the edit.
 * @param imageBase64DataUrl The base64-encoded data URL of the image to edit.
 * @param mimeType The MIME type of the image.
 * @returns A promise that resolves with the data URL of the edited image.
 */
export const editImage = async (prompt: string, imageBase64DataUrl: string, mimeType: string): Promise<string> => {
  try {
    // The Gemini API expects the raw base64 string, without the data URL prefix.
    const base64ImageData = imageBase64DataUrl.split(',')[1];
    if (!base64ImageData) {
      throw new Error("Invalid base64 data URL provided.");
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64ImageData,
              mimeType: mimeType,
            },
          },
          {
            text: prompt,
          },
        ],
      },
      config: {
          responseModalities: [Modality.IMAGE],
      },
    });

    const parts = response.candidates?.[0]?.content?.parts;
    if (parts) {
      for (const part of parts) {
        if (part.inlineData) {
          const base64ImageBytes: string = part.inlineData.data;
          // The API returns raw base64, so we need to construct the data URL
          const imageUrl = `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
          return imageUrl;
        }
      }
    }
    
    throw new Error("No image was generated in the response.");

  } catch (error) {
    console.error("Error editing image:", error);
    throw new Error("Failed to edit the image. Please check the console for details.");
  }
};
