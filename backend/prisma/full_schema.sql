-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "auth";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "auth"."aal_level" AS ENUM ('aal1', 'aal2', 'aal3');

-- CreateEnum
CREATE TYPE "auth"."code_challenge_method" AS ENUM ('s256', 'plain');

-- CreateEnum
CREATE TYPE "auth"."factor_status" AS ENUM ('unverified', 'verified');

-- CreateEnum
CREATE TYPE "auth"."factor_type" AS ENUM ('totp', 'webauthn', 'phone');

-- CreateEnum
CREATE TYPE "auth"."one_time_token_type" AS ENUM ('confirmation_token', 'reauthentication_token', 'recovery_token', 'email_change_token_new', 'email_change_token_current', 'phone_change_token');

-- CreateTable
CREATE TABLE "auth"."audit_log_entries" (
    "instance_id" UUID,
    "id" UUID NOT NULL,
    "payload" JSON,
    "created_at" TIMESTAMPTZ(6),
    "ip_address" VARCHAR(64) NOT NULL DEFAULT '',

    CONSTRAINT "audit_log_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."flow_state" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "auth_code" TEXT NOT NULL,
    "code_challenge_method" "auth"."code_challenge_method" NOT NULL,
    "code_challenge" TEXT NOT NULL,
    "provider_type" TEXT NOT NULL,
    "provider_access_token" TEXT,
    "provider_refresh_token" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "authentication_method" TEXT NOT NULL,
    "auth_code_issued_at" TIMESTAMPTZ(6),

    CONSTRAINT "flow_state_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."identities" (
    "provider_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "identity_data" JSONB NOT NULL,
    "provider" TEXT NOT NULL,
    "last_sign_in_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "email" TEXT DEFAULT lower((identity_data ->> 'email'::text)),
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),

    CONSTRAINT "identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."instances" (
    "id" UUID NOT NULL,
    "uuid" UUID,
    "raw_base_config" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."mfa_amr_claims" (
    "session_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "authentication_method" TEXT NOT NULL,
    "id" UUID NOT NULL,

    CONSTRAINT "amr_id_pk" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."mfa_challenges" (
    "id" UUID NOT NULL,
    "factor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL,
    "verified_at" TIMESTAMPTZ(6),
    "ip_address" INET NOT NULL,
    "otp_code" TEXT,
    "web_authn_session_data" JSONB,

    CONSTRAINT "mfa_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."mfa_factors" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "friendly_name" TEXT,
    "factor_type" "auth"."factor_type" NOT NULL,
    "status" "auth"."factor_status" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "secret" TEXT,
    "phone" TEXT,
    "last_challenged_at" TIMESTAMPTZ(6),
    "web_authn_credential" JSONB,
    "web_authn_aaguid" UUID,

    CONSTRAINT "mfa_factors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."one_time_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_type" "auth"."one_time_token_type" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "relates_to" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_time_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."refresh_tokens" (
    "instance_id" UUID,
    "id" BIGSERIAL NOT NULL,
    "token" VARCHAR(255),
    "user_id" VARCHAR(255),
    "revoked" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "parent" VARCHAR(255),
    "session_id" UUID,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."saml_providers" (
    "id" UUID NOT NULL,
    "sso_provider_id" UUID NOT NULL,
    "entity_id" TEXT NOT NULL,
    "metadata_xml" TEXT NOT NULL,
    "metadata_url" TEXT,
    "attribute_mapping" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "name_id_format" TEXT,

    CONSTRAINT "saml_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."saml_relay_states" (
    "id" UUID NOT NULL,
    "sso_provider_id" UUID NOT NULL,
    "request_id" TEXT NOT NULL,
    "for_email" TEXT,
    "redirect_to" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "flow_state_id" UUID,

    CONSTRAINT "saml_relay_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."schema_migrations" (
    "version" VARCHAR(255) NOT NULL,

    CONSTRAINT "schema_migrations_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "auth"."sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "factor_id" UUID,
    "aal" "auth"."aal_level",
    "not_after" TIMESTAMPTZ(6),
    "refreshed_at" TIMESTAMP(6),
    "user_agent" TEXT,
    "ip" INET,
    "tag" TEXT,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."sso_domains" (
    "id" UUID NOT NULL,
    "sso_provider_id" UUID NOT NULL,
    "domain" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sso_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."sso_providers" (
    "id" UUID NOT NULL,
    "resource_id" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sso_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."users" (
    "instance_id" UUID,
    "id" UUID NOT NULL,
    "aud" VARCHAR(255),
    "role" VARCHAR(255),
    "email" VARCHAR(255),
    "encrypted_password" VARCHAR(255),
    "email_confirmed_at" TIMESTAMPTZ(6),
    "invited_at" TIMESTAMPTZ(6),
    "confirmation_token" VARCHAR(255),
    "confirmation_sent_at" TIMESTAMPTZ(6),
    "recovery_token" VARCHAR(255),
    "recovery_sent_at" TIMESTAMPTZ(6),
    "email_change_token_new" VARCHAR(255),
    "email_change" VARCHAR(255),
    "email_change_sent_at" TIMESTAMPTZ(6),
    "last_sign_in_at" TIMESTAMPTZ(6),
    "raw_app_meta_data" JSONB,
    "raw_user_meta_data" JSONB,
    "is_super_admin" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "phone" TEXT,
    "phone_confirmed_at" TIMESTAMPTZ(6),
    "phone_change" TEXT DEFAULT '',
    "phone_change_token" VARCHAR(255) DEFAULT '',
    "phone_change_sent_at" TIMESTAMPTZ(6),
    "confirmed_at" TIMESTAMPTZ(6) DEFAULT LEAST(email_confirmed_at, phone_confirmed_at),
    "email_change_token_current" VARCHAR(255) DEFAULT '',
    "email_change_confirm_status" SMALLINT DEFAULT 0,
    "banned_until" TIMESTAMPTZ(6),
    "reauthentication_token" VARCHAR(255) DEFAULT '',
    "reauthentication_sent_at" TIMESTAMPTZ(6),
    "is_sso_user" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ(6),
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budgets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "account_code" BIGINT NOT NULL,
    "account_name" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_balances" (
    "account_id" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "year" BIGINT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "month" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(6) DEFAULT (now() AT TIME ZONE 'utc'::text),

    CONSTRAINT "financial_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "income_statements" (
    "account_id" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "year" BIGINT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "month" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(6) DEFAULT (now() AT TIME ZONE 'utc'::text),

    CONSTRAINT "income_statements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "first_name" VARCHAR(100),
    "last_name" VARCHAR(100),
    "role_id" UUID,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "code" VARCHAR(50),

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "name" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_budgets" (
    "id" SERIAL NOT NULL,
    "salesperson_code" VARCHAR(10) NOT NULL,
    "customer_code" VARCHAR(20) NOT NULL,
    "customer_name" TEXT,
    "pm_code" VARCHAR(10) NOT NULL,
    "item_no" VARCHAR(50) NOT NULL,
    "subfamily_code" VARCHAR(50) NOT NULL,
    "product_name" TEXT,
    "target_units" REAL DEFAULT 0,
    "unit_price_ly" DECIMAL(15,2) DEFAULT 0.00,
    "unit_price_ytd" DECIMAL(15,2) DEFAULT 0.00,
    "target_revenue" DECIMAL(15,2) DEFAULT 0.00,
    "working_days" SMALLINT,
    "budget_date" DATE NOT NULL,
    "monthly_budget" DECIMAL(15,2) DEFAULT 0.00,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "value_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reg_date" DATE NOT NULL,
    "movement_type" TEXT,
    "document_type" TEXT,
    "document_no" VARCHAR NOT NULL,
    "sales_amount" DECIMAL,
    "cost_amount" DECIMAL,
    "quantity" REAL NOT NULL,
    "unit_cost" DECIMAL NOT NULL,
    "item_no" VARCHAR NOT NULL,
    "salesperson_code" VARCHAR,
    "user_id" VARCHAR,
    "source_code" VARCHAR,
    "source_type" VARCHAR,
    "source_no" VARCHAR,
    "external_doc_no" VARCHAR,
    "dim1_code" VARCHAR,
    "dim2_code" VARCHAR,
    "entry_no" BIGINT NOT NULL,
    "source_description" TEXT,
    "source_order_no" VARCHAR,

    CONSTRAINT "value_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(100) NOT NULL,
    "route_path" VARCHAR(255) NOT NULL,
    "is_active" BOOLEAN DEFAULT true,

    CONSTRAINT "modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_modules" (
    "role_id" UUID NOT NULL,
    "module_id" UUID NOT NULL,
    "can_view" BOOLEAN DEFAULT true,

    CONSTRAINT "role_modules_pkey" PRIMARY KEY ("role_id","module_id")
);

-- CreateTable
CREATE TABLE "calendar" (
    "date" DATE NOT NULL,
    "year" SMALLINT NOT NULL,
    "quarter" SMALLINT NOT NULL,
    "month" SMALLINT NOT NULL,
    "day" SMALLINT NOT NULL,
    "day_of_week" SMALLINT NOT NULL,
    "month_name" VARCHAR(20) NOT NULL,
    "day_name" VARCHAR(20) NOT NULL,
    "is_weekend" BOOLEAN NOT NULL,
    "is_holiday" BOOLEAN DEFAULT false,
    "fiscal_year" SMALLINT,
    "fiscal_quarter" SMALLINT,

    CONSTRAINT "calendar_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" VARCHAR(50) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "balance_lcy" DECIMAL DEFAULT 0,
    "balance_due_lcy" DECIMAL DEFAULT 0,
    "credit_limit_lcy" DECIMAL DEFAULT 0,
    "blocked" VARCHAR(20),
    "privacy_blocked" BOOLEAN DEFAULT false,
    "salesperson_code" VARCHAR(20),
    "market_segment" VARCHAR(50),
    "business_model" VARCHAR(50),
    "total_sales" DECIMAL DEFAULT 0,
    "cost_profit_variance_lcy" DECIMAL DEFAULT 0,
    "adjusted_profit" DECIMAL DEFAULT 0,
    "adjusted_profit_pct" DECIMAL DEFAULT 0,
    "order_margin" DECIMAL DEFAULT 0,
    "invoice_margin" DECIMAL DEFAULT 0,
    "address" TEXT,
    "address_2" TEXT,
    "country_reg_code" VARCHAR(20),
    "city" VARCHAR(100),
    "county" VARCHAR(100),
    "post_code" VARCHAR(20),
    "phone_no" VARCHAR(50),
    "mobile_no" VARCHAR(50),
    "email" VARCHAR(255),
    "home_page" VARCHAR(255),
    "language_code" VARCHAR(10),
    "vat_no" VARCHAR(50),
    "customer_posting_group" VARCHAR(50),
    "payment_terms_code" VARCHAR(50),
    "payment_method_code" VARCHAR(50),
    "shipment_method_code" VARCHAR(50),
    "shipping_agent_code" VARCHAR(50),
    "payments_lcy" DECIMAL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "item_no" VARCHAR(50) NOT NULL,
    "description" VARCHAR(255),
    "type" VARCHAR(50),
    "inventory_qty" REAL NOT NULL DEFAULT 0,
    "is_assembly" BOOLEAN DEFAULT false,
    "base_uom" VARCHAR(20),
    "standard_cost" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "last_purchase_price" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "profit_margin_pct" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "unit_price" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "gen_bus_group" VARCHAR(50),
    "vat_group" VARCHAR(20),
    "vendor_no" VARCHAR(50),
    "subfamily_code" VARCHAR(50),
    "is_blocked" BOOLEAN DEFAULT false,
    "last_date_modified" DATE NOT NULL,
    "replenish_type" VARCHAR(50),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "family_code" VARCHAR(50) NOT NULL,
    "intermediate_subfamily_code" VARCHAR(50),
    "intermediate_subfamily_name" VARCHAR(255),
    "nested_subfamily_code" VARCHAR(50),
    "nested_subfamily_name" VARCHAR(255),
    "subfamily_code" VARCHAR(50) NOT NULL,
    "family_name" VARCHAR(255),
    "subfamily_name" VARCHAR(255),
    "pm_code" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_reps" (
    "code" VARCHAR NOT NULL,
    "name" TEXT NOT NULL,
    "commission_pct" DECIMAL(5,2) DEFAULT 0,
    "phone" VARCHAR,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_reps_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "sales_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "posting_date" DATE,
    "document_type" VARCHAR(50),
    "type" VARCHAR(50),
    "document_number" VARCHAR(50) NOT NULL,
    "item_code" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "unit_of_measure" VARCHAR(20),
    "quantity" DECIMAL(18,4) DEFAULT 0,
    "outstanding_quantity" DECIMAL(18,4) DEFAULT 0,
    "quantity_invoice" DECIMAL(18,4) DEFAULT 0,
    "qty_shipped_not_invoiced" DECIMAL(18,4) DEFAULT 0,
    "unit_price" DECIMAL(18,4) DEFAULT 0,
    "line_amount" DECIMAL(18,4) DEFAULT 0,
    "customer_code" VARCHAR(50) NOT NULL,
    "shipment_date" DATE,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_no" VARCHAR(20) NOT NULL,
    "disc_amount" DECIMAL(15,4) DEFAULT 0.0,
    "total_amount_excl_vat" DECIMAL(15,4) DEFAULT 0.0,
    "total_vat_amount" DECIMAL(15,4) DEFAULT 0.0,
    "total_amount_incl_vat" DECIMAL(15,4) DEFAULT 0.0,
    "invoice_margen" DECIMAL(15,4) DEFAULT 0.0,
    "customer_no" VARCHAR(20) NOT NULL,
    "your_reference" VARCHAR(100),
    "document_date" DATE,
    "posting_date" DATE,
    "quote_no" VARCHAR(20),
    "order_no" VARCHAR(20),
    "external_doc_no" VARCHAR(100),
    "corrected_invoice_no" VARCHAR(20),
    "shipment_no" VARCHAR(20),
    "shipment_date" DATE,
    "payment_terms_code" VARCHAR(50),
    "payment_method_code" VARCHAR(50),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_document_lines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_no" VARCHAR(20) NOT NULL,
    "line_no" INTEGER,
    "type" VARCHAR(50),
    "product_no" VARCHAR(50),
    "gen_prod_posting_group" VARCHAR(50),
    "vat_bus_posting_group" VARCHAR(50),
    "quantity" DECIMAL(18,4) DEFAULT 0.0,
    "unit_of_measure_code" VARCHAR(20),
    "unit_cost_lcy" DECIMAL(18,4) DEFAULT 0.0,
    "unit_price" DECIMAL(18,4) DEFAULT 0.0,
    "vat_percent" DECIMAL(5,2) DEFAULT 0.0,
    "line_disc_percent" DECIMAL(5,2) DEFAULT 0.0,
    "line_amount" DECIMAL(18,4) DEFAULT 0.0,
    "line_disc_amount" DECIMAL(18,4) DEFAULT 0.0,
    "margen_percent_ldr" DECIMAL(15,4) DEFAULT 0.0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_document_lines_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "audit_logs_instance_id_idx" ON "auth"."audit_log_entries"("instance_id");

-- CreateIndex
CREATE INDEX "flow_state_created_at_idx" ON "auth"."flow_state"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_auth_code" ON "auth"."flow_state"("auth_code");

-- CreateIndex
CREATE INDEX "idx_user_id_auth_method" ON "auth"."flow_state"("user_id", "authentication_method");

-- CreateIndex
CREATE INDEX "identities_email_idx" ON "auth"."identities"("email");

-- CreateIndex
CREATE INDEX "identities_user_id_idx" ON "auth"."identities"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "identities_provider_id_provider_unique" ON "auth"."identities"("provider_id", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "mfa_amr_claims_session_id_authentication_method_pkey" ON "auth"."mfa_amr_claims"("session_id", "authentication_method");

-- CreateIndex
CREATE INDEX "mfa_challenge_created_at_idx" ON "auth"."mfa_challenges"("created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "mfa_factors_last_challenged_at_key" ON "auth"."mfa_factors"("last_challenged_at");

-- CreateIndex
CREATE INDEX "factor_id_created_at_idx" ON "auth"."mfa_factors"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "mfa_factors_user_id_idx" ON "auth"."mfa_factors"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "mfa_factors_user_friendly_name_unique" ON "auth"."mfa_factors"("friendly_name", "user_id") WHERE (TRIM(BOTH FROM friendly_name) <> ''::text);

-- CreateIndex
CREATE UNIQUE INDEX "unique_phone_factor_per_user" ON "auth"."mfa_factors"("user_id", "phone");

-- CreateIndex
CREATE INDEX "one_time_tokens_relates_to_hash_idx" ON "auth"."one_time_tokens" USING HASH ("relates_to");

-- CreateIndex
CREATE INDEX "one_time_tokens_token_hash_hash_idx" ON "auth"."one_time_tokens" USING HASH ("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "one_time_tokens_user_id_token_type_key" ON "auth"."one_time_tokens"("user_id", "token_type");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_unique" ON "auth"."refresh_tokens"("token");

-- CreateIndex
CREATE INDEX "refresh_tokens_instance_id_idx" ON "auth"."refresh_tokens"("instance_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_instance_id_user_id_idx" ON "auth"."refresh_tokens"("instance_id", "user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_parent_idx" ON "auth"."refresh_tokens"("parent");

-- CreateIndex
CREATE INDEX "refresh_tokens_session_id_revoked_idx" ON "auth"."refresh_tokens"("session_id", "revoked");

-- CreateIndex
CREATE INDEX "refresh_tokens_updated_at_idx" ON "auth"."refresh_tokens"("updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "saml_providers_entity_id_key" ON "auth"."saml_providers"("entity_id");

-- CreateIndex
CREATE INDEX "saml_providers_sso_provider_id_idx" ON "auth"."saml_providers"("sso_provider_id");

-- CreateIndex
CREATE INDEX "saml_relay_states_created_at_idx" ON "auth"."saml_relay_states"("created_at" DESC);

-- CreateIndex
CREATE INDEX "saml_relay_states_for_email_idx" ON "auth"."saml_relay_states"("for_email");

-- CreateIndex
CREATE INDEX "saml_relay_states_sso_provider_id_idx" ON "auth"."saml_relay_states"("sso_provider_id");

-- CreateIndex
CREATE INDEX "sessions_not_after_idx" ON "auth"."sessions"("not_after" DESC);

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "auth"."sessions"("user_id");

-- CreateIndex
CREATE INDEX "user_id_created_at_idx" ON "auth"."sessions"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "sso_domains_sso_provider_id_idx" ON "auth"."sso_domains"("sso_provider_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_partial_key" ON "auth"."users"("email") WHERE (is_sso_user = false);

-- CreateIndex
CREATE UNIQUE INDEX "confirmation_token_idx" ON "auth"."users"("confirmation_token") WHERE ((confirmation_token)::text !~ '^[0-9 ]*$'::text);

-- CreateIndex
CREATE UNIQUE INDEX "recovery_token_idx" ON "auth"."users"("recovery_token") WHERE ((recovery_token)::text !~ '^[0-9 ]*$'::text);

-- CreateIndex
CREATE UNIQUE INDEX "email_change_token_new_idx" ON "auth"."users"("email_change_token_new") WHERE ((email_change_token_new)::text !~ '^[0-9 ]*$'::text);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "auth"."users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "email_change_token_current_idx" ON "auth"."users"("email_change_token_current") WHERE ((email_change_token_current)::text !~ '^[0-9 ]*$'::text);

-- CreateIndex
CREATE UNIQUE INDEX "reauthentication_token_idx" ON "auth"."users"("reauthentication_token") WHERE ((reauthentication_token)::text !~ '^[0-9 ]*$'::text);

-- CreateIndex
CREATE INDEX "users_instance_id_idx" ON "auth"."users"("instance_id");

-- CreateIndex
CREATE INDEX "users_is_anonymous_idx" ON "auth"."users"("is_anonymous");

-- CreateIndex
CREATE UNIQUE INDEX "financial_balances_id_key" ON "financial_balances"("id");

-- CreateIndex
CREATE INDEX "idx_balances_year_month" ON "financial_balances"("year", "month");

-- CreateIndex
CREATE INDEX "idx_income_year_month" ON "income_statements"("year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_email_key" ON "profiles"("email");

-- CreateIndex
CREATE INDEX "idx_profiles_role" ON "profiles"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "sales_budgets_id_key" ON "sales_budgets"("id");

-- CreateIndex
CREATE INDEX "idx_budget_date" ON "sales_budgets"("budget_date");

-- CreateIndex
CREATE INDEX "idx_customer" ON "sales_budgets"("customer_code");

-- CreateIndex
CREATE INDEX "idx_salesperson" ON "sales_budgets"("salesperson_code");

-- CreateIndex
CREATE UNIQUE INDEX "unique_entry_no_value_entries" ON "value_entries"("entry_no");

-- CreateIndex
CREATE INDEX "idx_value_reg_date" ON "value_entries"("reg_date");

-- CreateIndex
CREATE INDEX "idx_value_item" ON "value_entries"("item_no");

-- CreateIndex
CREATE INDEX "idx_value_salesperson" ON "value_entries"("salesperson_code");

-- CreateIndex
CREATE INDEX "idx_value_document_type" ON "value_entries"("document_type");

-- CreateIndex
CREATE UNIQUE INDEX "modules_name_key" ON "modules"("name");

-- CreateIndex
CREATE UNIQUE INDEX "customers_client_id_key" ON "customers"("client_id");

-- CreateIndex
CREATE UNIQUE INDEX "products_item_no_key" ON "products"("item_no");

-- CreateIndex
CREATE INDEX "idx_product_vendor" ON "products"("vendor_no");

-- CreateIndex
CREATE INDEX "idx_product_subfamily" ON "products"("subfamily_code");

-- CreateIndex
CREATE INDEX "idx_product_bus_group" ON "products"("gen_bus_group");

-- CreateIndex
CREATE UNIQUE INDEX "product_categories_subfamily_code_key" ON "product_categories"("subfamily_code");

-- CreateIndex
CREATE INDEX "idx_sales_reps_code" ON "sales_reps"("code");

-- CreateIndex
CREATE INDEX "idx_sales_orders_customer" ON "sales_orders"("customer_code");

-- CreateIndex
CREATE INDEX "idx_sales_orders_item" ON "sales_orders"("item_code");

-- CreateIndex
CREATE INDEX "idx_sales_orders_doc_no" ON "sales_orders"("document_number");

-- CreateIndex
CREATE UNIQUE INDEX "sales_documents_document_no_key" ON "sales_documents"("document_no");

-- CreateIndex
CREATE INDEX "idx_sales_documents_customer" ON "sales_documents"("customer_no");

-- CreateIndex
CREATE INDEX "idx_sales_documents_date" ON "sales_documents"("document_date");

-- CreateIndex
CREATE INDEX "idx_sales_document_lines_doc" ON "sales_document_lines"("document_no");

-- CreateIndex
CREATE INDEX "idx_sales_document_lines_prod" ON "sales_document_lines"("product_no");


-- AddForeignKey
ALTER TABLE "auth"."identities" ADD CONSTRAINT "identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."mfa_amr_claims" ADD CONSTRAINT "mfa_amr_claims_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."mfa_challenges" ADD CONSTRAINT "mfa_challenges_auth_factor_id_fkey" FOREIGN KEY ("factor_id") REFERENCES "auth"."mfa_factors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."mfa_factors" ADD CONSTRAINT "mfa_factors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."one_time_tokens" ADD CONSTRAINT "one_time_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."refresh_tokens" ADD CONSTRAINT "refresh_tokens_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."saml_providers" ADD CONSTRAINT "saml_providers_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."saml_relay_states" ADD CONSTRAINT "saml_relay_states_flow_state_id_fkey" FOREIGN KEY ("flow_state_id") REFERENCES "auth"."flow_state"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."saml_relay_states" ADD CONSTRAINT "saml_relay_states_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."sso_domains" ADD CONSTRAINT "sso_domains_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_date_fkey" FOREIGN KEY ("date") REFERENCES "calendar"("date") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_code_fkey" FOREIGN KEY ("code") REFERENCES "sales_reps"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "sales_budgets" ADD CONSTRAINT "sales_budgets_budget_date_fkey" FOREIGN KEY ("budget_date") REFERENCES "calendar"("date") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_budgets" ADD CONSTRAINT "sales_budgets_customer_code_fkey" FOREIGN KEY ("customer_code") REFERENCES "customers"("client_id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_budgets" ADD CONSTRAINT "sales_budgets_salesperson_code_fkey" FOREIGN KEY ("salesperson_code") REFERENCES "sales_reps"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "value_entries" ADD CONSTRAINT "value_entries_reg_date_fkey" FOREIGN KEY ("reg_date") REFERENCES "calendar"("date") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_modules" ADD CONSTRAINT "role_modules_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "role_modules" ADD CONSTRAINT "role_modules_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_salesperson_code_fkey" FOREIGN KEY ("salesperson_code") REFERENCES "sales_reps"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_subfamily_code_fkey" FOREIGN KEY ("subfamily_code") REFERENCES "product_categories"("subfamily_code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_customer_code_fkey" FOREIGN KEY ("customer_code") REFERENCES "customers"("client_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_item_code_fkey" FOREIGN KEY ("item_code") REFERENCES "products"("item_no") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_documents" ADD CONSTRAINT "sales_documents_customer_no_fkey" FOREIGN KEY ("customer_no") REFERENCES "customers"("client_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_document_lines" ADD CONSTRAINT "sales_document_lines_document_no_fkey" FOREIGN KEY ("document_no") REFERENCES "sales_documents"("document_no") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_document_lines" ADD CONSTRAINT "sales_document_lines_product_no_fkey" FOREIGN KEY ("product_no") REFERENCES "products"("item_no") ON DELETE CASCADE ON UPDATE CASCADE;

