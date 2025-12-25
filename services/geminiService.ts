
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { ScriptSegment, VoiceName, AspectRatio, PanDirection, VisualStyle } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const PAN_OPTIONS: PanDirection[] = ['left', 'right', 'up', 'down', 'center'];

/**
 * Determines if input is a topic or script and segments it.
 */
export const processScriptInput = async (
  input: string, 
  minDuration: number, 
  maxDuration: number,
  aspectRatio: AspectRatio
): Promise<ScriptSegment[]> => {
  const arDesc = aspectRatio === '16:9' ? 'Landscape' : aspectRatio === '1:1' ? 'Square' : 'Vertical';

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Task: Create a video script for the following input.
    Input: "${input}"
    
    Constraints:
    1. Split the script into distinct visual scenes.
    2. Each scene's narration MUST be concise enough to be spoken in ${minDuration}-${maxDuration} seconds. Keep sentences punchy.
    3. If the input is just a topic, write a compelling script first.
    
    Output Format: JSON Array ONLY.
    Each item in the array must have:
    - "text": The exact voiceover text (keep it short!).
    - "imagePrompt": A highly detailed description for an AI image generator (${arDesc} ${aspectRatio}).
    - "duration": Estimated duration in seconds (${minDuration}-${maxDuration}).`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            text: { type: Type.STRING },
            imagePrompt: { type: Type.STRING },
            duration: { type: Type.NUMBER },
          },
          required: ["text", "imagePrompt", "duration"]
        }
      }
    }
  });

  try {
    let cleanText = response.text || "[]";
    const firstBracket = cleanText.indexOf('[');
    const lastBracket = cleanText.lastIndexOf(']');
    
    if (firstBracket !== -1 && lastBracket !== -1) {
      cleanText = cleanText.substring(firstBracket, lastBracket + 1);
    }
    
    const rawData = JSON.parse(cleanText);
    
    if (!Array.isArray(rawData)) {
      throw new Error("Response is not an array");
    }

    // Map with auto-randomized motion
    return rawData.map((item: any, index: number) => {
      // Randomize motion for better default aesthetics
      const randomPan = PAN_OPTIONS[Math.floor(Math.random() * PAN_OPTIONS.length)];
      // Vary zoom slightly between 0.1 and 0.25
      const randomZoom = 0.1 + (Math.random() * 0.15); 

      return {
        id: index + 1, // Will be offset later if we add intro
        text: item.text || "Scene " + (index + 1),
        imagePrompt: item.imagePrompt || "Abstract cinematic background",
        duration: Math.max(minDuration, Math.min(item.duration || 4, maxDuration)),
        panDirection: randomPan,
        zoomSpeed: parseFloat(randomZoom.toFixed(2))
      };
    });
  } catch (e) {
    console.error("Failed to parse script segments:", e);
    return [{
      id: 1,
      text: "We encountered an issue parsing the script. Please try again.",
      imagePrompt: "Error warning screen, abstract red and black geometry",
      duration: minDuration,
      error: "Parsing Failed"
    }];
  }
};

/**
 * Generates an image for a single segment.
 */
export const generateImageForSegment = async (prompt: string, aspectRatio: AspectRatio, style: VisualStyle = 'Cinematic'): Promise<string> => {
  try {
    // Append style to prompt
    const styledPrompt = `${style} style. ${prompt}. High quality, 8k resolution, detailed texture.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { text: styledPrompt }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio 
        }
      }
    });

    for (const part of response.candidates?.[0]?.content.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image data found");
  } catch (e) {
    console.error("Image generation failed", e);
    throw e;
  }
};

/**
 * Generates audio for a single segment text.
 */
export const generateSpeech = async (text: string, voiceName: VoiceName): Promise<string> => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("No audio generated");
  return base64Audio;
};

/**
 * Generates a sound effect based on description.
 */
export const generateSoundEffect = async (description: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-native-audio-preview-09-2025",
      contents: [{ parts: [{ text: `Generate a sound effect for: ${description}. Do not include speech.` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No SFX generated");
    return base64Audio;
  } catch (e) {
    console.warn("SFX generation failed, skipping", e);
    return "";
  }
};
