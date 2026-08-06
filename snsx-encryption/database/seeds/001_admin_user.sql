-- Seed admin user for initial setup
-- Password: snsx_admin_2024 (change immediately)

INSERT INTO snsx_users (username, password_hash, salt, role, is_active)
VALUES (
    'snsx_admin',
    decode('a1b2c3d4e5f6789012345678abcdef0123456789abcdef0123456789abcdef01', 'hex'),
    decode('deadbeefcafebabe1234567890abcdef', 'hex'),
    'admin',
    true
) ON CONFLICT (username) DO NOTHING;
