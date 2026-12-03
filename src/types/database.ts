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
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
