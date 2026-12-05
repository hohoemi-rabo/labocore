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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          body: string
          class_id: string | null
          created_at: string
          ends_on: string
          id: string
          starts_on: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          class_id?: string | null
          created_at?: string
          ends_on: string
          id?: string
          starts_on: string
          title: string
        }
        Update: {
          body?: string
          class_id?: string | null
          created_at?: string
          ends_on?: string
          id?: string
          starts_on?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          created_at: string
          id: string
          lesson_date: string
          memo: string | null
          status: string
          student_id: string
          unit_price_at_time: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lesson_date: string
          memo?: string | null
          status: string
          student_id: string
          unit_price_at_time: number
        }
        Update: {
          created_at?: string
          id?: string
          lesson_date?: string
          memo?: string | null
          status?: string
          student_id?: string
          unit_price_at_time?: number
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      business_settings: {
        Row: {
          address: string | null
          bank_account_holder: string | null
          bank_account_number: string | null
          bank_account_type: string | null
          bank_branch: string | null
          bank_name: string | null
          email: string | null
          id: number
          invoice_registration_number: string | null
          owner_name: string
          phone: string | null
          postal_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          bank_account_holder?: string | null
          bank_account_number?: string | null
          bank_account_type?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          email?: string | null
          id?: number
          invoice_registration_number?: string | null
          owner_name: string
          phone?: string | null
          postal_code?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          bank_account_holder?: string | null
          bank_account_number?: string | null
          bank_account_type?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          email?: string | null
          id?: number
          invoice_registration_number?: string | null
          owner_name?: string
          phone?: string | null
          postal_code?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      classes: {
        Row: {
          created_at: string
          end_time: string | null
          id: string
          is_active: boolean
          name: string
          next_lesson_date: string | null
          next_lesson_note: string | null
          next_lesson_theme: string | null
          start_time: string | null
          theme_color: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time?: string | null
          id?: string
          is_active?: boolean
          name: string
          next_lesson_date?: string | null
          next_lesson_note?: string | null
          next_lesson_theme?: string | null
          start_time?: string | null
          theme_color?: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string | null
          id?: string
          is_active?: boolean
          name?: string
          next_lesson_date?: string | null
          next_lesson_note?: string | null
          next_lesson_theme?: string | null
          start_time?: string | null
          theme_color?: string
          weekday?: number
        }
        Relationships: []
      }
      clients: {
        Row: {
          address: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          honorific: string
          id: string
          is_active: boolean
          name: string
          note: string | null
          phone: string | null
          postal_code: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          honorific?: string
          id?: string
          is_active?: boolean
          name: string
          note?: string | null
          phone?: string | null
          postal_code?: string | null
        }
        Update: {
          address?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          honorific?: string
          id?: string
          is_active?: boolean
          name?: string
          note?: string | null
          phone?: string | null
          postal_code?: string | null
        }
        Relationships: []
      }
      closed_days: {
        Row: {
          closed_date: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          closed_date: string
          id?: string
          reason?: string | null
        }
        Update: {
          closed_date?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      document_counters: {
        Row: {
          doc_type: string
          last_no: number
          year: number
        }
        ComputedFields: never
        Insert: {
          doc_type: string
          last_no: number
          year: number
        }
        Update: {
          doc_type?: string
          last_no?: number
          year?: number
        }
        Relationships: []
      }
      document_items: {
        Row: {
          amount: number
          description: string
          document_id: string
          id: string
          quantity: number
          sort_order: number
          unit: string | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          description: string
          document_id: string
          id?: string
          quantity?: number
          sort_order?: number
          unit?: string | null
          unit_price: number
        }
        Update: {
          amount?: number
          description?: string
          document_id?: string
          id?: string
          quantity?: number
          sort_order?: number
          unit?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          brand: string
          client_id: string | null
          created_at: string
          doc_number: string | null
          doc_type: string
          due_date: string | null
          id: string
          issue_date: string
          issued_at: string | null
          issuer_snapshot: Json | null
          note: string | null
          paid_date: string | null
          payment_method: string | null
          receipt_note: string | null
          recipient_address: string | null
          recipient_honorific: string | null
          recipient_name: string
          source_document_id: string | null
          status: string
          student_id: string | null
          subject: string | null
          tax_mode: string | null
          total_amount: number
          updated_at: string
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          brand: string
          client_id?: string | null
          created_at?: string
          doc_number?: string | null
          doc_type: string
          due_date?: string | null
          id?: string
          issue_date?: string
          issued_at?: string | null
          issuer_snapshot?: Json | null
          note?: string | null
          paid_date?: string | null
          payment_method?: string | null
          receipt_note?: string | null
          recipient_address?: string | null
          recipient_honorific?: string | null
          recipient_name: string
          source_document_id?: string | null
          status?: string
          student_id?: string | null
          subject?: string | null
          tax_mode?: string | null
          total_amount?: number
          updated_at?: string
          voided_at?: string | null
        }
        Update: {
          brand?: string
          client_id?: string | null
          created_at?: string
          doc_number?: string | null
          doc_type?: string
          due_date?: string | null
          id?: string
          issue_date?: string
          issued_at?: string | null
          issuer_snapshot?: Json | null
          note?: string | null
          paid_date?: string | null
          payment_method?: string | null
          receipt_note?: string | null
          recipient_address?: string | null
          recipient_honorific?: string | null
          recipient_name?: string
          source_document_id?: string | null
          status?: string
          student_id?: string | null
          subject?: string | null
          tax_mode?: string | null
          total_amount?: number
          updated_at?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_records: {
        Row: {
          class_id: string
          created_at: string
          id: string
          image_urls: string[]
          lesson_date: string
          memo: string
          prompt: string | null
          status: string
          theme: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          image_urls?: string[]
          lesson_date: string
          memo: string
          prompt?: string | null
          status?: string
          theme: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          image_urls?: string[]
          lesson_date?: string
          memo?: string
          prompt?: string | null
          status?: string
          theme?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_records_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          id: string
          is_paid: boolean
          paid_at: string | null
          student_id: string
          target_month: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_paid?: boolean
          paid_at?: string | null
          student_id: string
          target_month: string
        }
        Update: {
          id?: string
          is_paid?: boolean
          paid_at?: string | null
          student_id?: string
          target_month?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          birth_date: string | null
          class_id: string
          created_at: string
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relation: string | null
          id: string
          is_active: boolean
          kana: string
          name: string
          note: string | null
          phone: string | null
          smartphone_os: string | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          birth_date?: string | null
          class_id: string
          created_at?: string
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relation?: string | null
          id?: string
          is_active?: boolean
          kana: string
          name: string
          note?: string | null
          phone?: string | null
          smartphone_os?: string | null
          unit_price?: number
        }
        Update: {
          address?: string | null
          birth_date?: string | null
          class_id?: string
          created_at?: string
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relation?: string | null
          id?: string
          is_active?: boolean
          kana?: string
          name?: string
          note?: string | null
          phone?: string | null
          smartphone_os?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "students_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      issue_document: {
        Args: { p_id: string }
        Returns: {
          brand: string
          client_id: string | null
          created_at: string
          doc_number: string | null
          doc_type: string
          due_date: string | null
          id: string
          issue_date: string
          issued_at: string | null
          issuer_snapshot: Json | null
          note: string | null
          paid_date: string | null
          payment_method: string | null
          receipt_note: string | null
          recipient_address: string | null
          recipient_honorific: string | null
          recipient_name: string
          source_document_id: string | null
          status: string
          student_id: string | null
          subject: string | null
          tax_mode: string | null
          total_amount: number
          updated_at: string
          voided_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_document_draft: {
        Args: { p_doc: Json; p_id: string; p_items: Json }
        Returns: undefined
      }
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
