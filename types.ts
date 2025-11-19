export interface MemeTemplate {
  id: string;
  url: string;
  name: string;
}

export interface MemeState {
  imageUrl: string | null;
  topText: string;
  bottomText: string;
  isGenerating: boolean;
  isEditing: boolean;
  generatedCaptions: string[];
  error: string | null;
}

export enum EditorMode {
  CAPTION = 'CAPTION',
  EDIT = 'EDIT',
}