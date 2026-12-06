export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      resumes: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          template_id: string;
          page_size: string;
          font: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title?: string;
          template_id?: string;
          page_size?: string;
          font?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          template_id?: string;
          page_size?: string;
          font?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      resume_sections: {
        Row: {
          id: string;
          resume_id: string;
          section_type: string;
          title: string;
          position: number;
          is_visible: boolean;
          is_collapsed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          resume_id: string;
          section_type: string;
          title: string;
          position?: number;
          is_visible?: boolean;
          is_collapsed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          position?: number;
          is_visible?: boolean;
          is_collapsed?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'resume_sections_resume_id_fkey';
            columns: ['resume_id'];
            isOneToOne: false;
            referencedRelation: 'resumes';
            referencedColumns: ['id'];
          },
        ];
      };
      import_jobs: {
        Row: {
          id: string;
          user_id: string;
          status: ImportJobStatus;
          file_name: string;
          file_type: 'pdf' | 'docx';
          file_size: number;
          file_path: string | null;
          file_deleted_at: string | null;
          ai_consent: boolean;
          page_count: number | null;
          used_ocr: boolean;
          used_ai: boolean;
          extracted_text: string | null;
          result: Json | null;
          warnings: Json;
          error_code: string | null;
          error_message: string | null;
          resume_id: string | null;
          locked_until: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: ImportJobStatus;
          file_name: string;
          file_type: 'pdf' | 'docx';
          file_size: number;
          file_path?: string | null;
          file_deleted_at?: string | null;
          ai_consent?: boolean;
          page_count?: number | null;
          used_ocr?: boolean;
          used_ai?: boolean;
          extracted_text?: string | null;
          result?: Json | null;
          warnings?: Json;
          error_code?: string | null;
          error_message?: string | null;
          resume_id?: string | null;
          locked_until?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: ImportJobStatus;
          file_name?: string;
          file_type?: 'pdf' | 'docx';
          file_size?: number;
          file_path?: string | null;
          file_deleted_at?: string | null;
          ai_consent?: boolean;
          page_count?: number | null;
          used_ocr?: boolean;
          used_ai?: boolean;
          extracted_text?: string | null;
          result?: Json | null;
          warnings?: Json;
          error_code?: string | null;
          error_message?: string | null;
          resume_id?: string | null;
          locked_until?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      resume_entries: {
        Row: {
          id: string;
          section_id: string;
          entry_type: string;
          content: Json;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          section_id: string;
          entry_type: string;
          content?: Json;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          content?: Json;
          position?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'resume_entries_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'resume_sections';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_resume_with_sections: {
        Args: { p_title: string; p_sections: Json };
        Returns: string;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type ImportJobStatus =
  | 'awaiting_upload' | 'validating' | 'extracting' | 'ocr' | 'analyzing' | 'creating' | 'completed' | 'failed';
