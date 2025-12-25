
import JSZip from 'jszip';
import { ScriptSegment } from '../types';

export const downloadImagesAsZip = async (segments: ScriptSegment[]) => {
  const zip = new JSZip();
  const folder = zip.folder("viscript_images");

  if (!folder) return;

  const validSegments = segments.filter(s => s.imageUrl);

  for (const segment of validSegments) {
    // Extract base64 data
    const base64Data = segment.imageUrl!.split(',')[1];
    // Add to zip: filename format 1.png, 2.png etc.
    folder.file(`${segment.id}.png`, base64Data, { base64: true });
  }

  const content = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(content);
  
  const link = document.createElement("a");
  link.href = url;
  link.download = "viscript_assets.zip";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
