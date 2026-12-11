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
          /** App language preference (v1.3.3); null = not chosen (English). */
          locale?: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          locale?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          locale?: string | null;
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
          /** Language of the resume's headings and dates (v1.3.3): 'en' | 'id'. */
          language?: string;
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
          language?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          template_id?: string;
          page_size?: string;
          font?: string;
          language?: string;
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
      ai_usage: {
        Row: {
          id: string;
          user_id: string;
          feature: 'import' | 'analysis';
          request_key: string;
          status: 'reserved' | 'succeeded' | 'failed' | 'released' | 'expired';
          model: string | null;
          input_tokens: number | null;
          output_tokens: number | null;
          latency_ms: number | null;
          cost_usd: number | null;
          error_code: string | null;
          created_at: string;
          finished_at: string | null;
        };
        // Written only through reserve_ai_usage / finish_ai_usage.
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      resume_analyses: {
        Row: {
          id: string;
          user_id: string;
          request_id: string;
          resume_id: string | null;
          source_type: string;
          source_label: string;
          language: string;
          rubric_version: string;
          prompt_version: string;
          model: string;
          overall_score: number | null;
          coverage: number;
          category_scores: Json;
          report: Json;
          created_at: string;
          /** v1.4.1 (nullable): fingerprint of the analyzed text and the resume's last change at that time. */
          content_hash: string | null;
          resume_updated_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          request_id: string;
          resume_id?: string | null;
          source_type: string;
          source_label?: string;
          language: string;
          rubric_version: string;
          prompt_version: string;
          model: string;
          overall_score?: number | null;
          coverage: number;
          category_scores: Json;
          report: Json;
          created_at?: string;
          content_hash?: string | null;
          resume_updated_at?: string | null;
        };
        // Saved reports are never changed.
        Update: { [_ in never]: never };
        Relationships: [];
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
      reserve_ai_usage: {
        Args: { p_feature: string; p_request_key: string; p_monthly_limit: number; p_daily_attempt_limit: number; p_global_daily_limit: number };
        Returns: Json;
      };
      finish_ai_usage: {
        Args: {
          p_id: string; p_outcome: string; p_model: string | null; p_input_tokens: number; p_output_tokens: number;
          p_latency_ms: number; p_cost_usd: number; p_error_code: string | null;
        };
        Returns: boolean;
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
  | 'awaiting_upload' | 'validating' | 'extracting' | 'ocr' | 'analyzing' | 'review' | 'creating' | 'completed' | 'failed';
