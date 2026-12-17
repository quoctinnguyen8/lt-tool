// seed.cs - file-based C# app: seed user test E2E friend (riêng, ngoài dự án)
// Cơ chế login: client gửi mock token `mock-{email}-{fullname}-{subject}` khi ở Expo Go.
// Server (Development) parse: email=parts[1], fullname=parts[2] ('_'->space), subject=parts[3] (phần đầu trước '-')
// => ProviderUserId = subject phải khớp để login được.
//
// CHẠY LẠI AN TOÀN: upsert theo email + (provider_name, provider_user_id).
#:package Npgsql@10.0.0
using Npgsql;

var cs = "Host=165.101.47.167;Port=5432;Database=lingthu_game_dev_3;Username=lingthu_ct;Password=L!ng7hu#202^";
await using var conn = new NpgsqlConnection(cs);
await conn.OpenAsync();

// subject phải là phần đầu tiên trước '-' (server split theo '-' rồi lấy parts[3])
var users = new[]
{
    ("expotester@gmail.com", "Expo Tester", "expo"),      // khớp mock token mặc định trong GoogleButton.tsx
    ("friend2@gmail.com",    "Friend Two",   "friend2"),
    ("friend3@gmail.com",    "Friend Three", "friend3"),
};

foreach (var (email, fullName, subject) in users)
{
    var now = DateTime.UtcNow;

    // 1. Upsert auth_users theo email
    await using (var cmd = new NpgsqlCommand(@"
        INSERT INTO auth_users (id, email, phone_number, full_name, avatar, is_active, blocked_until, blocked_reason, last_login_at, created_at, updated_at, deleted_at)
        VALUES (gen_random_uuid(), @email, NULL, @fullName, NULL, TRUE, NULL, NULL, NULL, @now, @now, NULL)
        ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name, updated_at = EXCLUDED.updated_at", conn))
    {
        cmd.Parameters.AddWithValue("email", email);
        cmd.Parameters.AddWithValue("fullName", fullName);
        cmd.Parameters.AddWithValue("now", now);
        await cmd.ExecuteNonQueryAsync();
    }

    // 2. Upsert provider theo unique (provider_name, provider_user_id)
    await using (var cmd = new NpgsqlCommand(@"
        INSERT INTO auth_user_providers (id, user_id, provider_name, provider_user_id, created_at, updated_at, deleted_at)
        VALUES (gen_random_uuid(), (SELECT id FROM auth_users WHERE email = @email), 'Google', @subject, @now, @now, NULL)
        ON CONFLICT (provider_name, provider_user_id)
        DO UPDATE SET user_id = (SELECT id FROM auth_users WHERE email = @email), updated_at = EXCLUDED.updated_at", conn))
    {
        cmd.Parameters.AddWithValue("email", email);
        cmd.Parameters.AddWithValue("subject", subject);
        cmd.Parameters.AddWithValue("now", now);
        await cmd.ExecuteNonQueryAsync();
    }

    Console.WriteLine($"OK: {email} ({fullName}) subject='{subject}'");
}

// Xác nhận
Console.WriteLine("=== seeded users ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT u.email, u.full_name, p.provider_user_id
    FROM auth_users u JOIN auth_user_providers p ON p.user_id = u.id
    WHERE u.email IN ('expotester@gmail.com','friend2@gmail.com','friend3@gmail.com')
    ORDER BY u.email", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var found = 0;
    while (await r.ReadAsync())
    {
        found++;
        Console.WriteLine($"  {r.GetString(0)} | {r.GetString(1)} | subject={r.GetString(2)}");
    }
    Console.WriteLine($"  (found {found} rows)");
}

Console.WriteLine("=== DONE ===");
