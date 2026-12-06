export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_otp_challenges: {
        Row: {
          attempts: number
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          max_attempts: number
          otp_hash: string
          recipient_email: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id: string
          max_attempts?: number
          otp_hash: string
          recipient_email: string
        }
        Update: {
          attempts?: number
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          max_attempts?: number
          otp_hash?: string
          recipient_email?: string
        }
        Relationships: []
      }
      availability_overrides: {
        Row: {
          created_at: string
          id: number
          is_blocked: boolean
          override_date: string
          reason: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          is_blocked?: boolean
          override_date: string
          reason?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: never
          is_blocked?: boolean
          override_date?: string
          reason?: string
          updated_at?: string
        }
        Relationships: []
      }
      availability_rules: {
        Row: {
          created_at: string
          day_of_week: number
          id: number
          is_active: boolean
          slot_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          id?: never
          is_active?: boolean
          slot_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          id?: never
          is_active?: boolean
          slot_time?: string
          updated_at?: string
        }
        Relationships: []
      }
      client_reservations: {
        Row: {
          admin_note: string
          archived_at: string | null
          attachment_name: string
          attachment_size: number
          avatar_url: string
          budget_range: string
          client_email: string
          client_name: string
          contact_handle: string
          created_at: string
          id: number
          is_archived: boolean
          meeting_url: string
          preferred_channel: string
          project_category: string
          project_details: string
          project_title: string
          slot_date: string
          slot_end_time: string
          slot_time: string
          status: string
          target_timeline: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          archived_at?: string | null
          attachment_name?: string
          attachment_size?: number
          avatar_url?: string
          budget_range?: string
          client_email?: string
          client_name: string
          contact_handle?: string
          created_at?: string
          id?: never
          is_archived?: boolean
          meeting_url?: string
          preferred_channel?: string
          project_category: string
          project_details: string
          project_title: string
          slot_date: string
          slot_end_time?: string
          slot_time: string
          status?: string
          target_timeline?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string
          archived_at?: string | null
          attachment_name?: string
          attachment_size?: number
          avatar_url?: string
          budget_range?: string
          client_email?: string
          client_name?: string
          contact_handle?: string
          created_at?: string
          id?: never
          is_archived?: boolean
          meeting_url?: string
          preferred_channel?: string
          project_category?: string
          project_details?: string
          project_title?: string
          slot_date?: string
          slot_end_time?: string
          slot_time?: string
          status?: string
          target_timeline?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      client_reviews: {
        Row: {
          auth_provider: string
          author_name: string
          author_role: string
          avatar_url: string
          comment: string
          created_at: string
          edit_count: number
          edited_at: string | null
          id: number
          is_anonymous: boolean
          is_visible: boolean
          original_comment: string | null
          original_rating: number | null
          rating: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          auth_provider?: string
          author_name: string
          author_role?: string
          avatar_url?: string
          comment: string
          created_at?: string
          edit_count?: number
          edited_at?: string | null
          id?: never
          is_anonymous?: boolean
          is_visible?: boolean
          original_comment?: string | null
          original_rating?: number | null
          rating: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          auth_provider?: string
          author_name?: string
          author_role?: string
          avatar_url?: string
          comment?: string
          created_at?: string
          edit_count?: number
          edited_at?: string | null
          id?: never
          is_anonymous?: boolean
          is_visible?: boolean
          original_comment?: string | null
          original_rating?: number | null
          rating?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      contact_info: {
        Row: {
          created_at: string
          email: string
          facebook_name: string
          facebook_url: string
          github_url: string
          id: number
          linkedin_url: string
          phone: string
          profile_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          facebook_name: string
          facebook_url?: string
          github_url?: string
          id?: never
          linkedin_url?: string
          phone: string
          profile_id: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          facebook_name?: string
          facebook_url?: string
          github_url?: string
          id?: never
          linkedin_url?: string
          phone?: string
          profile_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_info_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      navigation_links: {
        Row: {
          created_at: string
          href: string
          id: number
          is_active: boolean
          label: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          href: string
          id?: never
          is_active?: boolean
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          href?: string
          id?: never
          is_active?: boolean
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      photos: {
        Row: {
          alt_text: string
          content_base64: string | null
          created_at: string
          filename: string
          id: number
          kind: string
          mime_type: string
          public_url: string
          size_bytes: number
          storage_bucket: string | null
          storage_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string
          content_base64?: string | null
          created_at?: string
          filename: string
          id?: never
          kind: string
          mime_type: string
          public_url: string
          size_bytes: number
          storage_bucket?: string | null
          storage_path?: string | null
          updated_at?: string
        }
        Update: {
          alt_text?: string
          content_base64?: string | null
          created_at?: string
          filename?: string
          id?: never
          kind?: string
          mime_type?: string
          public_url?: string
          size_bytes?: number
          storage_bucket?: string | null
          storage_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string
          age: number
          brand: string
          created_at: string
          current_year: string
          full_name: string
          id: number
          objective: string
          photo_id: number | null
          photo_url: string
          program: string
          school: string
          short_name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          age: number
          brand: string
          created_at?: string
          current_year: string
          full_name: string
          id?: never
          objective: string
          photo_id?: number | null
          photo_url: string
          program: string
          school: string
          short_name: string
          slug?: string
          updated_at?: string
        }
        Update: {
          address?: string
          age?: number
          brand?: string
          created_at?: string
          current_year?: string
          full_name?: string
          id?: never
          objective?: string
          photo_id?: number | null
          photo_url?: string
          program?: string
          school?: string
          short_name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
        ]
      }
      project_gallery: {
        Row: {
          caption: string
          created_at: string
          id: number
          image_url: string
          photo_id: number | null
          project_id: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          caption?: string
          created_at?: string
          id?: never
          image_url: string
          photo_id?: number | null
          project_id: number
          sort_order?: number
        }
        Update: {
          caption?: string
          created_at?: string
          id?: never
          image_url?: string
          photo_id?: number | null
          project_id?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_gallery_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_gallery_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_tech_stack: {
        Row: {
          created_at: string
          id: number
          project_id: number
          sort_order: number
          technology: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          project_id: number
          sort_order?: number
          technology: string
        }
        Update: {
          created_at?: string
          id?: never
          project_id?: number
          sort_order?: number
          technology?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_tech_stack_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          accent_color: string
          cover_photo_id: number | null
          cover_url: string
          created_at: string
          description: string
          id: number
          live_url: string
          published: boolean
          repo_url: string
          role: string
          slug: string
          sort_order: number
          tagline: string
          title: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          cover_photo_id?: number | null
          cover_url: string
          created_at?: string
          description?: string
          id?: never
          live_url?: string
          published?: boolean
          repo_url?: string
          role?: string
          slug: string
          sort_order?: number
          tagline?: string
          title: string
          updated_at?: string
          year: number
        }
        Update: {
          accent_color?: string
          cover_photo_id?: number | null
          cover_url?: string
          created_at?: string
          description?: string
          id?: never
          live_url?: string
          published?: boolean
          repo_url?: string
          role?: string
          slug?: string
          sort_order?: number
          tagline?: string
          title?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "projects_cover_photo_id_fkey"
            columns: ["cover_photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_attachments: {
        Row: {
          content_bytes: string
          created_at: string
          file_name: string
          id: number
          mime_type: string
          reservation_id: number
          size_bytes: number
        }
        ComputedFields: never
        Insert: {
          content_bytes: string
          created_at?: string
          file_name: string
          id?: never
          mime_type?: string
          reservation_id: number
          size_bytes: number
        }
        Update: {
          content_bytes?: string
          created_at?: string
          file_name?: string
          id?: never
          mime_type?: string
          reservation_id?: number
          size_bytes?: number
        }
        Relationships: [
          {
            foreignKeyName: "reservation_attachments_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: true
            referencedRelation: "client_reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      review_cooldown_state: {
        Row: {
          id: number
          reset_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          reset_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          reset_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      review_fingerprints: {
        Row: {
          created_at: string
          device_hash: string
          id: number
          ip_hash: string
          is_anonymous: boolean
          review_id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_hash?: string
          id?: never
          ip_hash?: string
          is_anonymous?: boolean
          review_id: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_hash?: string
          id?: never
          ip_hash?: string
          is_anonymous?: boolean
          review_id?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "review_fingerprints_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: true
            referencedRelation: "client_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          brand: string
          contact_heading: string
          copyright_year: number
          created_at: string
          hero_eyebrow: string
          id: number
          site_description: string
          site_title: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          contact_heading?: string
          copyright_year?: number
          created_at?: string
          hero_eyebrow?: string
          id?: never
          site_description: string
          site_title: string
          slug?: string
          updated_at?: string
        }
        Update: {
          brand?: string
          contact_heading?: string
          copyright_year?: number
          created_at?: string
          hero_eyebrow?: string
          id?: never
          site_description?: string
          site_title?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      skills: {
        Row: {
          category: string
          created_at: string
          id: number
          name: string
          profile_id: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: never
          name: string
          profile_id: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: never
          name?: string
          profile_id?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skills_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_cancel_user_reservation: {
        Args: { p_id: number; p_token: string; p_user_id: string }
        Returns: boolean
      }
      admin_create_otp_challenge: {
        Args: {
          p_challenge_id: string
          p_otp_hash: string
          p_recipient_email: string
          p_token: string
          p_ttl_seconds?: number
        }
        Returns: Json
      }
      admin_create_reservation: {
        Args: {
          p_attachment_base64?: string
          p_attachment_mime?: string
          p_attachment_name?: string
          p_attachment_size?: number
          p_avatar_url: string
          p_budget_range: string
          p_client_email: string
          p_client_name: string
          p_contact_handle: string
          p_preferred_channel: string
          p_project_category: string
          p_project_details: string
          p_project_title: string
          p_slot_date: string
          p_slot_end_time?: string
          p_slot_time: string
          p_target_timeline: string
          p_token: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_create_review: {
        Args: {
          p_auth_provider: string
          p_author_name: string
          p_author_role: string
          p_avatar_url: string
          p_comment: string
          p_device_hash?: string
          p_ip_hash?: string
          p_is_anonymous: boolean
          p_rating: number
          p_token: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_delete_reservation: {
        Args: { p_id: number; p_token: string }
        Returns: boolean
      }
      admin_delete_review: {
        Args: { p_id: number; p_token: string }
        Returns: boolean
      }
      admin_edit_review: {
        Args: {
          p_comment: string
          p_device_hash: string
          p_id: number
          p_rating?: number
          p_token: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_get_projects: { Args: { p_token: string }; Returns: Json }
      admin_get_reservation_attachment: {
        Args: { p_reservation_id: number; p_token: string }
        Returns: Json
      }
      admin_get_reviewer_state: {
        Args: {
          p_device_hash?: string
          p_ip_hash?: string
          p_token: string
          p_user_id?: string
        }
        Returns: Json
      }
      admin_get_user_reservation_attachment: {
        Args: { p_reservation_id: number; p_token: string; p_user_id: string }
        Returns: Json
      }
      admin_list_reservations: { Args: { p_token: string }; Returns: Json }
      admin_list_reviews: { Args: { p_token: string }; Returns: Json }
      admin_list_user_reservations: {
        Args: { p_token: string; p_user_id: string }
        Returns: Json
      }
      admin_reset_review_cooldowns: {
        Args: { p_token: string }
        Returns: string
      }
      admin_save_availability: {
        Args: { p_overrides: Json; p_rules: Json; p_token: string }
        Returns: undefined
      }
      admin_save_photo: {
        Args: {
          p_alt_text: string
          p_content_base64: string
          p_filename: string
          p_kind: string
          p_mime_type: string
          p_size_bytes: number
          p_token: string
        }
        Returns: string
      }
      admin_save_portfolio: {
        Args: { p_token: string; payload: Json }
        Returns: undefined
      }
      admin_set_review_visibility: {
        Args: { p_id: number; p_token: string; p_visible: boolean }
        Returns: Json
      }
      admin_update_reservation: {
        Args: {
          p_admin_note: string
          p_id: number
          p_is_archived?: boolean
          p_meeting_url: string
          p_status: string
          p_token: string
        }
        Returns: Json
      }
      admin_verify_otp_challenge: {
        Args: { p_challenge_id: string; p_otp_hash: string; p_token: string }
        Returns: Json
      }
      format_public_client_name: {
        Args: { p_full_name: string }
        Returns: string
      }
      get_public_schedule_and_queue: {
        Args: { p_from_date: string; p_to_date: string }
        Returns: Json
      }
      replace_portfolio_data: { Args: { payload: Json }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
