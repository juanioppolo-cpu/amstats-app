export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          id: number
          metadata: Json
          organization_id: string
          target_id: string | null
          target_type: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          id?: never
          metadata?: Json
          organization_id: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          id?: never
          metadata?: Json
          organization_id?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_organization_id_actor_user_id_fkey"
            columns: ["organization_id", "actor_user_id"]
            isOneToOne: false
            referencedRelation: "member_directory"
            referencedColumns: ["organization_id", "user_id"]
          },
          {
            foreignKeyName: "audit_log_organization_id_actor_user_id_fkey"
            columns: ["organization_id", "actor_user_id"]
            isOneToOne: false
            referencedRelation: "organization_memberships"
            referencedColumns: ["organization_id", "user_id"]
          },
          {
            foreignKeyName: "audit_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      form_responses: {
        Row: {
          answers: Json
          created_at: string
          definition_key: string
          definition_version: number
          domain: Database["public"]["Enums"]["form_domain"]
          id: string
          organization_form_template_id: string
          organization_id: string
          player_id: string
          recorded_at: string
          submitted_by_user_id: string | null
          updated_at: string
        }
        Insert: {
          answers?: Json
          created_at?: string
          definition_key: string
          definition_version: number
          domain: Database["public"]["Enums"]["form_domain"]
          id?: string
          organization_form_template_id: string
          organization_id: string
          player_id: string
          recorded_at?: string
          submitted_by_user_id?: string | null
          updated_at?: string
        }
        Update: {
          answers?: Json
          created_at?: string
          definition_key?: string
          definition_version?: number
          domain?: Database["public"]["Enums"]["form_domain"]
          id?: string
          organization_form_template_id?: string
          organization_id?: string
          player_id?: string
          recorded_at?: string
          submitted_by_user_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_responses_organization_id_organization_form_template__fkey"
            columns: [
              "organization_id",
              "organization_form_template_id",
              "domain",
            ]
            isOneToOne: false
            referencedRelation: "organization_form_templates"
            referencedColumns: ["organization_id", "id", "domain"]
          },
          {
            foreignKeyName: "form_responses_organization_id_player_id_fkey"
            columns: ["organization_id", "player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "form_responses_organization_id_submitted_by_user_id_fkey"
            columns: ["organization_id", "submitted_by_user_id"]
            isOneToOne: false
            referencedRelation: "member_directory"
            referencedColumns: ["organization_id", "user_id"]
          },
          {
            foreignKeyName: "form_responses_organization_id_submitted_by_user_id_fkey"
            columns: ["organization_id", "submitted_by_user_id"]
            isOneToOne: false
            referencedRelation: "organization_memberships"
            referencedColumns: ["organization_id", "user_id"]
          },
        ]
      }
      form_template_definitions: {
        Row: {
          created_at: string
          description: string | null
          domain: Database["public"]["Enums"]["form_domain"]
          fields: Json
          key: string
          title: string
          version: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          domain: Database["public"]["Enums"]["form_domain"]
          fields: Json
          key: string
          title: string
          version: number
        }
        Update: {
          created_at?: string
          description?: string | null
          domain?: Database["public"]["Enums"]["form_domain"]
          fields?: Json
          key?: string
          title?: string
          version?: number
        }
        Relationships: []
      }
      membership_roles: {
        Row: {
          created_at: string
          membership_id: string
          organization_id: string
          role: Database["public"]["Enums"]["organization_role"]
        }
        Insert: {
          created_at?: string
          membership_id: string
          organization_id: string
          role: Database["public"]["Enums"]["organization_role"]
        }
        Update: {
          created_at?: string
          membership_id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["organization_role"]
        }
        Relationships: [
          {
            foreignKeyName: "membership_roles_organization_id_membership_id_fkey"
            columns: ["organization_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "organization_memberships"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      organization_form_templates: {
        Row: {
          created_at: string
          definition_key: string
          definition_version: number
          domain: Database["public"]["Enums"]["form_domain"]
          id: string
          organization_id: string
          published_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          definition_key: string
          definition_version: number
          domain: Database["public"]["Enums"]["form_domain"]
          id?: string
          organization_id: string
          published_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          definition_key?: string
          definition_version?: number
          domain?: Database["public"]["Enums"]["form_domain"]
          id?: string
          organization_id?: string
          published_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_form_templates_definition_key_definition_vers_fkey"
            columns: ["definition_key", "definition_version", "domain"]
            isOneToOne: false
            referencedRelation: "form_template_definitions"
            referencedColumns: ["key", "version", "domain"]
          },
          {
            foreignKeyName: "organization_form_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invitation_teams: {
        Row: {
          created_at: string
          invitation_id: string
          organization_id: string
          team_id: string
        }
        Insert: {
          created_at?: string
          invitation_id: string
          organization_id: string
          team_id: string
        }
        Update: {
          created_at?: string
          invitation_id?: string
          organization_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invitation_teams_organization_id_invitation_i_fkey"
            columns: ["organization_id", "invitation_id"]
            isOneToOne: false
            referencedRelation: "organization_invitations"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "organization_invitation_teams_organization_id_team_id_fkey"
            columns: ["organization_id", "team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      organization_invitations: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          claim_created: boolean
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          delivery_state: string | null
          email_normalized: string
          expires_at: string
          id: string
          invited_by: string
          organization_id: string
          provider_invitation_id: string | null
          roles: Database["public"]["Enums"]["organization_role"][]
          status: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          claim_created?: boolean
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          delivery_state?: string | null
          email_normalized: string
          expires_at: string
          id?: string
          invited_by: string
          organization_id: string
          provider_invitation_id?: string | null
          roles: Database["public"]["Enums"]["organization_role"][]
          status: string
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          claim_created?: boolean
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          delivery_state?: string | null
          email_normalized?: string
          expires_at?: string
          id?: string
          invited_by?: string
          organization_id?: string
          provider_invitation_id?: string | null
          roles?: Database["public"]["Enums"]["organization_role"][]
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_invitations_organization_id_invited_by_fkey"
            columns: ["organization_id", "invited_by"]
            isOneToOne: false
            referencedRelation: "member_directory"
            referencedColumns: ["organization_id", "user_id"]
          },
          {
            foreignKeyName: "organization_invitations_organization_id_invited_by_fkey"
            columns: ["organization_id", "invited_by"]
            isOneToOne: false
            referencedRelation: "organization_memberships"
            referencedColumns: ["organization_id", "user_id"]
          },
        ]
      }
      organization_memberships: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          status: Database["public"]["Enums"]["organization_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          status?: Database["public"]["Enums"]["organization_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          status?: Database["public"]["Enums"]["organization_status"]
          updated_at?: string
        }
        Relationships: []
      }
      player_accounts: {
        Row: {
          created_at: string
          organization_id: string
          player_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          organization_id: string
          player_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          player_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_accounts_organization_id_player_id_fkey"
            columns: ["organization_id", "player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "player_accounts_organization_id_user_id_fkey"
            columns: ["organization_id", "user_id"]
            isOneToOne: true
            referencedRelation: "member_directory"
            referencedColumns: ["organization_id", "user_id"]
          },
          {
            foreignKeyName: "player_accounts_organization_id_user_id_fkey"
            columns: ["organization_id", "user_id"]
            isOneToOne: true
            referencedRelation: "organization_memberships"
            referencedColumns: ["organization_id", "user_id"]
          },
        ]
      }
      players: {
        Row: {
          active: boolean
          created_at: string
          date_of_birth: string | null
          full_name: string
          id: string
          organization_id: string
          position: string | null
          sport: Database["public"]["Enums"]["sport_type"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          date_of_birth?: string | null
          full_name: string
          id?: string
          organization_id: string
          position?: string | null
          sport: Database["public"]["Enums"]["sport_type"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          date_of_birth?: string | null
          full_name?: string
          id?: string
          organization_id?: string
          position?: string | null
          sport?: Database["public"]["Enums"]["sport_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "players_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      team_players: {
        Row: {
          created_at: string
          organization_id: string
          player_id: string
          team_id: string
        }
        Insert: {
          created_at?: string
          organization_id: string
          player_id: string
          team_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          player_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_players_organization_id_player_id_fkey"
            columns: ["organization_id", "player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "team_players_organization_id_team_id_fkey"
            columns: ["organization_id", "team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      team_staff: {
        Row: {
          created_at: string
          membership_id: string
          organization_id: string
          team_id: string
        }
        Insert: {
          created_at?: string
          membership_id: string
          organization_id: string
          team_id: string
        }
        Update: {
          created_at?: string
          membership_id?: string
          organization_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_staff_organization_id_membership_id_fkey"
            columns: ["organization_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "organization_memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "team_staff_organization_id_team_id_fkey"
            columns: ["organization_id", "team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      teams: {
        Row: {
          active: boolean
          category: string | null
          created_at: string
          id: string
          name: string
          normalized_name: string | null
          organization_id: string
          sport: Database["public"]["Enums"]["sport_type"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          category?: string | null
          created_at?: string
          id?: string
          name: string
          normalized_name?: string | null
          organization_id: string
          sport: Database["public"]["Enums"]["sport_type"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          created_at?: string
          id?: string
          name?: string
          normalized_name?: string | null
          organization_id?: string
          sport?: Database["public"]["Enums"]["sport_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      member_directory: {
        Row: {
          active_roles:
            | Database["public"]["Enums"]["organization_role"][]
            | null
          display_name: string | null
          organization_id: string | null
          team_names: string[] | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_invitation: { Args: never; Returns: string }
      archive_player: {
        Args: { target_organization_id: string; target_player_id: string }
        Returns: undefined
      }
      assign_player_to_team: {
        Args: {
          target_organization_id: string
          target_player_id: string
          target_team_id: string
        }
        Returns: undefined
      }
      begin_invitation_sending: {
        Args: { target_claim_token: string; target_invitation_id: string }
        Returns: undefined
      }
      claim_invitation_delivery: {
        Args: {
          requested_by_user_id: string
          requested_expires_at: string
          requested_roles: Database["public"]["Enums"]["organization_role"][]
          requested_team_ids: string[]
          target_email_normalized: string
          target_organization_id: string
        }
        Returns: {
          created_by_claim: boolean
          delivery_claim_token: string
          delivery_phase: string
          invitation_id: string
          invitation_status: string
          outcome: string
          provider_id: string
        }[]
      }
      create_player: {
        Args: {
          player_date_of_birth: string
          player_full_name: string
          player_position: string
          player_sport: Database["public"]["Enums"]["sport_type"]
          target_organization_id: string
        }
        Returns: {
          active: boolean
          created_at: string
          date_of_birth: string | null
          full_name: string
          id: string
          organization_id: string
          position: string | null
          sport: Database["public"]["Enums"]["sport_type"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "players"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_team: {
        Args: {
          target_organization_id: string
          team_category: string
          team_name: string
          team_sport: Database["public"]["Enums"]["sport_type"]
        }
        Returns: {
          active: boolean
          category: string | null
          created_at: string
          id: string
          name: string
          normalized_name: string | null
          organization_id: string
          sport: Database["public"]["Enums"]["sport_type"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "teams"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fail_invitation_delivery: {
        Args: { target_claim_token: string; target_invitation_id: string }
        Returns: boolean
      }
      finalize_invitation_delivery: {
        Args: {
          target_claim_token: string
          target_invitation_id: string
          target_provider_id: string
        }
        Returns: undefined
      }
      get_my_active_memberships: {
        Args: never
        Returns: {
          id: string
          organization_id: string
          organization_name: string
          roles: Database["public"]["Enums"]["organization_role"][]
        }[]
      }
      publish_form_template: {
        Args: {
          target_definition_key: string
          target_definition_version: number
          target_organization_id: string
        }
        Returns: {
          created_at: string
          definition_key: string
          definition_version: number
          domain: Database["public"]["Enums"]["form_domain"]
          id: string
          organization_id: string
          published_at: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "organization_form_templates"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      retire_form_template: {
        Args: { target_definition_key: string; target_organization_id: string }
        Returns: {
          created_at: string
          definition_key: string
          definition_version: number
          domain: Database["public"]["Enums"]["form_domain"]
          id: string
          organization_id: string
          published_at: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "organization_form_templates"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_membership_roles: {
        Args: {
          assigned_roles: Database["public"]["Enums"]["organization_role"][]
          target_membership_id: string
          target_organization_id: string
        }
        Returns: undefined
      }
      submit_form_response: {
        Args: {
          response_answers: Json
          response_recorded_at: string
          target_organization_form_template_id: string
          target_organization_id: string
          target_player_id: string
        }
        Returns: {
          answers: Json
          created_at: string
          definition_key: string
          definition_version: number
          domain: Database["public"]["Enums"]["form_domain"]
          id: string
          organization_form_template_id: string
          organization_id: string
          player_id: string
          recorded_at: string
          submitted_by_user_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "form_responses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_form_response_batch: {
        Args: {
          response_entries: Json
          response_recorded_at: string
          target_organization_form_template_id: string
          target_organization_id: string
        }
        Returns: {
          answers: Json
          created_at: string
          definition_key: string
          definition_version: number
          domain: Database["public"]["Enums"]["form_domain"]
          id: string
          organization_form_template_id: string
          organization_id: string
          player_id: string
          recorded_at: string
          submitted_by_user_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "form_responses"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      update_organization: {
        Args: {
          organization_name: string
          organization_slug: string
          target_organization_id: string
        }
        Returns: {
          created_at: string
          id: string
          name: string
          slug: string
          status: Database["public"]["Enums"]["organization_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "organizations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_player: {
        Args: {
          player_date_of_birth: string
          player_full_name: string
          player_position: string
          player_sport: Database["public"]["Enums"]["sport_type"]
          target_organization_id: string
          target_player_id: string
        }
        Returns: {
          active: boolean
          created_at: string
          date_of_birth: string | null
          full_name: string
          id: string
          organization_id: string
          position: string | null
          sport: Database["public"]["Enums"]["sport_type"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "players"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      form_domain:
        | "wellness"
        | "nutrition"
        | "medical"
        | "physical"
        | "attendance"
      membership_status: "invited" | "active" | "suspended" | "left"
      organization_role:
        | "owner"
        | "coach"
        | "medical"
        | "nutritionist"
        | "analyst"
        | "player"
      organization_status: "active" | "suspended"
      sport_type: "rugby" | "hockey"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      form_domain: [
        "wellness",
        "nutrition",
        "medical",
        "physical",
        "attendance",
      ],
      membership_status: ["invited", "active", "suspended", "left"],
      organization_role: [
        "owner",
        "coach",
        "medical",
        "nutritionist",
        "analyst",
        "player",
      ],
      organization_status: ["active", "suspended"],
      sport_type: ["rugby", "hockey"],
    },
  },
} as const

