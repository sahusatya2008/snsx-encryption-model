-- SNSX Encryption Database Schema
-- PostgreSQL migration for production deployment

BEGIN;

-- Users and authentication
CREATE TABLE IF NOT EXISTS snsx_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(64) UNIQUE NOT NULL,
    password_hash BYTEA NOT NULL,
    salt BYTEA NOT NULL,
    public_key BYTEA,
    device_fingerprint BYTEA,
    role VARCHAR(16) DEFAULT 'user',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_login TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}'
);

-- Encryption sessions
CREATE TABLE IF NOT EXISTS snsx_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES snsx_users(id) ON DELETE CASCADE,
    session_key BYTEA NOT NULL,
    entropy_seed BYTEA,
    layer_states BYTEA,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    is_ephemeral BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}'
);

-- Encrypted vault items
CREATE TABLE IF NOT EXISTS snsx_vault_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES snsx_users(id) ON DELETE CASCADE,
    name VARCHAR(256) NOT NULL,
    mime_type VARCHAR(128),
    original_size BIGINT,
    encrypted_size BIGINT,
    fragment_count INTEGER,
    layer_count SMALLINT DEFAULT 10,
    permutation_seed BYTEA,
    verification_token BYTEA,
    storage_path TEXT,
    is_distributed BOOLEAN DEFAULT false,
    self_destruct BOOLEAN DEFAULT false,
    access_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    last_accessed_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'
);

-- Fragments for distributed storage
CREATE TABLE IF NOT EXISTS snsx_fragments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vault_item_id UUID REFERENCES snsx_vault_items(id) ON DELETE CASCADE,
    fragment_index INTEGER NOT NULL,
    fragment_size INTEGER NOT NULL,
    storage_node VARCHAR(256),
    permutation_id INTEGER,
    layer_sequence BYTEA,
    checksum BYTEA,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(vault_item_id, fragment_index)
);

-- Audit log
CREATE TABLE IF NOT EXISTS snsx_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES snsx_users(id),
    session_id UUID,
    action VARCHAR(64) NOT NULL,
    resource_type VARCHAR(32),
    resource_id VARCHAR(128),
    status VARCHAR(16),
    duration_ms INTEGER,
    ip_address INET,
    user_agent TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Encryption keys (encrypted at rest)
CREATE TABLE IF NOT EXISTS snsx_key_material (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES snsx_users(id) ON DELETE CASCADE,
    key_type VARCHAR(16) NOT NULL,
    key_data BYTEA NOT NULL,
    key_hash BYTEA NOT NULL,
    derivation_rounds INTEGER DEFAULT 1000,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    is_revoked BOOLEAN DEFAULT false
);

-- Shared access tokens
CREATE TABLE IF NOT EXISTS snsx_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vault_item_id UUID REFERENCES snsx_vault_items(id) ON DELETE CASCADE,
    share_token VARCHAR(64) UNIQUE NOT NULL,
    access_count INTEGER DEFAULT 0,
    max_access_count INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN DEFAULT true
);

-- Indexes
CREATE INDEX idx_snsx_sessions_user ON snsx_sessions(user_id);
CREATE INDEX idx_snsx_sessions_expires ON snsx_sessions(expires_at);
CREATE INDEX idx_snsx_vault_user ON snsx_vault_items(user_id);
CREATE INDEX idx_snsx_vault_expires ON snsx_vault_items(expires_at);
CREATE INDEX idx_snsx_audit_user ON snsx_audit_log(user_id);
CREATE INDEX idx_snsx_audit_action ON snsx_audit_log(action);
CREATE INDEX idx_snsx_audit_created ON snsx_audit_log(created_at);
CREATE INDEX idx_snsx_fragments_vault ON snsx_fragments(vault_item_id);
CREATE INDEX idx_snsx_shares_token ON snsx_shares(share_token);
CREATE INDEX idx_snsx_shares_expires ON snsx_shares(expires_at);

-- Audit trigger function
CREATE OR REPLACE FUNCTION snsx_audit_trigger()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO snsx_audit_log (user_id, action, resource_type, resource_id, metadata)
    VALUES (
        current_setting('snsx.user_id')::UUID,
        TG_OP || ' ' || TG_TABLE_NAME,
        TG_TABLE_NAME,
        NEW.id::TEXT,
        row_to_json(NEW)
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMIT;
