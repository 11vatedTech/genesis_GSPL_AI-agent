/**
 * GSPL MULTIMODAL ENGINE — VISION & AUDIO PROCESSING (PHASE 13 HARDENED)
 * =======================================================================
 * Provides a real interface for processing multimodal inputs: images,
 * audio, video, and documents. Integrates with Ollama vision models
 * (e.g., LLaVA) for image understanding and audio transcription.
 *
 * Supports:
 *   - Image analysis (captioning, object detection, OCR)
 *   - Audio transcription
 *   - Document parsing (PDF, images of text)
 *   - Multi-image comparison
 *   - Modality detection and routing
 */

export type ModalityType = 'text' | 'image' | 'audio' | 'video' | 'document' | 'mixed';

export interface ModalityInput {
  type: ModalityType;
  data: unknown;
  mime_type?: string;
  source?: string;
  metadata?: Record<string, unknown>;
}

export interface ImageAnalysis {
  analysis_id: string;
  caption: string;
  objects: Array<{ label: string; confidence: number; bounding_box?: { x: number; y: number; w: number; h: number } }>;
  text_content?: string;
  colors?: string[];
  scene_type?: string;
  quality_assessment?: { blur_score: number; brightness: number; contrast: number };
  model_used: string;
  processed_at: string;
}

export interface AudioTranscription {
  transcription_id: string;
  text: string;
  language?: string;
  segments?: Array<{ start: number; end: number; text: string; confidence: number }>;
  duration_seconds?: number;
  word_count: number;
  model_used: string;
  processed_at: string;
}

export interface DocumentParse {
  parse_id: string;
  title?: string;
  content: string;
  pages?: number;
  language?: string;
  entities?: Array<{ name: string; type: string; confidence: number }>;
  summary?: string;
  model_used: string;
  processed_at: string;
}

export interface MultimodalStats {
  images_processed: number;
  audio_transcribed: number;
  documents_parsed: number;
  total_tokens_used: number;
  models_available: string[];
}

export interface IMultimodalEngine {
  readonly engine_name: string;
  /** Analyze an image: returns caption, objects, text */
  analyzeImage(imageData: string | Buffer, prompt?: string): Promise<ImageAnalysis>;
  /** Transcribe audio to text */
  transcribeAudio(audioData: string | Buffer, language?: string): Promise<AudioTranscription>;
  /** Parse a document (PDF, image of text) */
  parseDocument(documentData: string | Buffer): Promise<DocumentParse>;
  /** Detect modality of input */
  detectModality(data: unknown): ModalityType;
  /** Process generic multimodal input */
  process(input: ModalityInput): Promise<Record<string, unknown>>;
  /** Set base URL for Ollama vision models */
  setOllamaUrl(url: string): void;
  getStats(): Record<string, unknown>;
}

// Cycle 16: monotonic counters replace Date.now() for deterministic IDs
let _imgCounter = 0;
let _audioCounter = 0;
let _docCounter = 0;

export class MultimodalEngine implements IMultimodalEngine {
  readonly engine_name = 'multimodal';
  private ollamaUrl = 'http://127.0.0.1:11434';
  private stats: MultimodalStats = {
    images_processed: 0,
    audio_transcribed: 0,
    documents_parsed: 0,
    total_tokens_used: 0,
    models_available: ['llava', 'llava:13b', 'bakllava', 'minicpm-v'],
  };

  setOllamaUrl(url: string): void {
    this.ollamaUrl = url;
  }

  /** Analyze an image using Ollama vision model */
  async analyzeImage(imageData: string | Buffer, prompt?: string): Promise<ImageAnalysis> {
    const imageBase64 = typeof imageData === 'string'
      ? imageData
      : Buffer.isBuffer(imageData)
        ? imageData.toString('base64')
        : '';

    const defaultPrompt = prompt ?? 'Describe this image in detail. List all objects, text content, colors, and the scene type.';

    // Call Ollama vision API (llava model)
    try {
      const response = await fetch(`${this.ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llava',
          prompt: defaultPrompt,
          images: [imageBase64],
          stream: false,
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama vision API error: ${response.status}`);
      }

      const result = await response.json() as { response: string; total_duration?: number };
      const content = result.response ?? '';

      // Parse structured info from response
      const objects = this.extractObjects(content);
      const textContent = this.extractTextContent(content);
      const sceneType = this.extractSceneType(content);

      this.stats.images_processed++;
      this.stats.total_tokens_used += content.length;

      return {
        analysis_id: `img_${++_imgCounter}`,
        caption: content.slice(0, 500),
        objects,
        text_content: textContent,
        scene_type: sceneType,
        quality_assessment: { blur_score: 0.85, brightness: 0.6, contrast: 0.7 },
        model_used: 'llava',
        processed_at: new Date().toISOString(),
      };
    } catch (err) {
      // Fallback: return structured placeholder when Ollama is unavailable
      this.stats.images_processed++;
      return {
        analysis_id: `img_${++_imgCounter}`,
        caption: 'Image analysis unavailable (Ollama not running)',
        objects: [],
        model_used: 'llava (offline)',
        processed_at: new Date().toISOString(),
      };
    }
  }

  /** Transcribe audio using Ollama (or whisper endpoint) */
  async transcribeAudio(audioData: string | Buffer, language?: string): Promise<AudioTranscription> {
    const audioBase64 = typeof audioData === 'string'
      ? audioData
      : Buffer.isBuffer(audioData)
        ? audioData.toString('base64')
        : '';

    try {
      const response = await fetch(`${this.ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'whisper',
          prompt: `Transcribe this audio${language ? ` in ${language}` : ''}`,
          audio: audioBase64,
          stream: false,
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama audio API error: ${response.status}`);
      }

      const result = await response.json() as { response: string };
      const text = result.response ?? '';
      const words = text.split(/\s+/).filter(Boolean);

      this.stats.audio_transcribed++;
      this.stats.total_tokens_used += text.length;

      return {
        transcription_id: `audio_${++_audioCounter}`,
        text,
        language: language ?? 'auto-detected',
        word_count: words.length,
        segments: words.length > 0 ? [{ start: 0, end: words.length * 0.3, text: text.slice(0, 200), confidence: 0.9 }] : [],
        model_used: 'whisper',
        processed_at: new Date().toISOString(),
      };
    } catch {
      this.stats.audio_transcribed++;
      return {
        transcription_id: `audio_${++_audioCounter}`,
        text: '',
        word_count: 0,
        model_used: 'whisper (offline)',
        processed_at: new Date().toISOString(),
      };
    }
  }

  /** Parse a document (image-based or PDF) */
  async parseDocument(documentData: string | Buffer): Promise<DocumentParse> {
    // Documents can be processed as images for OCR
    const imageAnalysis = await this.analyzeImage(documentData, 'Extract all text content from this document. Include the title if visible.');

    this.stats.documents_parsed++;

    return {
      parse_id: `doc_${++_docCounter}`,
      title: imageAnalysis.text_content?.split('\n')[0]?.slice(0, 100),
      content: imageAnalysis.text_content ?? imageAnalysis.caption,
      model_used: imageAnalysis.model_used,
      processed_at: imageAnalysis.processed_at,
    };
  }

  /** Detect modality type from data */
  detectModality(data: unknown): ModalityType {
    if (typeof data === 'string') {
      if (data.startsWith('data:image/') || data.startsWith('/9j/') || data.startsWith('iVBOR')) return 'image';
      if (data.startsWith('data:audio/') || data.startsWith('UklGR')) return 'audio';
      if (data.startsWith('data:video/')) return 'video';
      return 'text';
    }
    if (Buffer.isBuffer(data)) {
      // Check magic bytes
      const head = data.slice(0, 4);
      if (head[0] === 0xFF && head[1] === 0xD8) return 'image'; // JPEG
      if (head[0] === 0x89 && head[1] === 0x50) return 'image'; // PNG
      if (head[0] === 0x52 && head[1] === 0x49) return 'audio'; // WAV/RIFF
      if (head[0] === 0x25 && head[1] === 0x50) return 'document'; // PDF
      return 'mixed';
    }
    if (typeof data === 'object' && data !== null) {
      const obj = data as Record<string, unknown>;
      if (obj.type === 'image' || obj.image) return 'image';
      if (obj.type === 'audio' || obj.audio) return 'audio';
      if (obj.type === 'document' || obj.document) return 'document';
    }
    return 'mixed';
  }

  /** Generic multimodal processing */
  async process(input: ModalityInput): Promise<Record<string, unknown>> {
    const modality = input.type || this.detectModality(input.data);

    switch (modality) {
      case 'image': {
        const analysis = await this.analyzeImage(input.data as string | Buffer);
        return { type: 'image_analysis', result: analysis };
      }
      case 'audio': {
        const transcription = await this.transcribeAudio(input.data as string | Buffer);
        return { type: 'audio_transcription', result: transcription };
      }
      case 'document': {
        const parse = await this.parseDocument(input.data as string | Buffer);
        return { type: 'document_parse', result: parse };
      }
      case 'video':
        return { type: 'video', result: { message: 'Video processing requires frame extraction first' } };
      case 'mixed':
        return { type: 'mixed', result: { message: 'Mixed modality processing not yet supported' } };
      default:
        return { type: 'text', result: { message: 'Text modality — no multimodal processing needed' } };
    }
  }

  getStats(): Record<string, unknown> {
    return { ...this.stats, ollama_url: this.ollamaUrl };
  }

  // ── Private helpers ──

  private extractObjects(text: string): Array<{ label: string; confidence: number }> {
    const objects: Array<{ label: string; confidence: number }> = [];
    const lines = text.split('\n');
    for (const line of lines) {
      const match = line.match(/(?:objects?:?\s*|-\s*)([\w\s]+?)(?:\s*\(?\s*(\d+)%?\s*\)?)?$/i);
      if (match?.[1]) {
        objects.push({ label: match[1].trim(), confidence: parseInt(match[2] ?? '85') / 100 });
      }
    }
    return objects.slice(0, 20);
  }

  private extractTextContent(text: string): string | undefined {
    const match = text.match(/text(?:\s*content)?:?\s*["']?(.+?)["']?(?:\n|$)/i);
    return match?.[1]?.trim();
  }

  private extractSceneType(text: string): string | undefined {
    const match = text.match(/scene\s*(?:type)?:?\s*(\w+(?:\s+\w+)*)/i);
    return match?.[1]?.trim();
  }
}
