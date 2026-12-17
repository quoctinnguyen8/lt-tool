// seed_requests_dev2.cs - seed user test + lời mời kết bạn cho dev_2
// - Target user: 019fcdae-d17b-7497-9ce8-a9b4eacfb566 (nguyenquoctin9x@gmail.com)
// - Seed 2 user test (friend2, friend3) để làm người gửi/nhận
// - Incoming: friend2, friend3 -> target (target nhận được)
// - Outgoing: target -> friend2, friend3 (target đã gửi)
// - Status = 'pending' (khớp FriendRequestStatus.Pending)
// - Idempotent: upsert user theo email, requests ON CONFLICT DO NOTHING
// - Course: 00000000-0000-0000-0003-000000000001 (course active duy nhất dev_2)
#:package Npgsql@10.0.0
using Npgsql;

var cs = "Host=165.101.47.167;Port=5432;Database=lingthu_game_dev_2;Username=lingthu_ct;Password=L!ng7hu#202^";
var targetUserId = Guid.Parse("019fcdae-d17b-7497-9ce8-a9b4eacfb566");
var courseId = Guid.Parse("00000000-0000-0000-0003-000000000001");

await using var conn = new NpgsqlConnection(cs);
await conn.OpenAsync();

// 1. Seed user test (login bằng mock token: mock-{email}-{fullname}-{subject})
var users = new[]
{
    ("friend2@gmail.com", "Friend Two",   "friend2"),
    ("friend3@gmail.com", "Friend Three", "friend3"),
};

foreach (var (email, fullName, subject) in users)
{
    var now = DateTime.UtcNow;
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
    Console.WriteLine($"OK user: {email} ({fullName}) subject='{subject}'");
}

// 2. Seed lời mời kết bạn
// incoming: friend2/friend3 -> target  |  outgoing: target -> friend2/friend3
var requests = new[]
{
    ("incoming", "friend2@gmail.com"),
    ("incoming", "friend3@gmail.com"),
    ("outgoing", "friend2@gmail.com"),
    ("outgoing", "friend3@gmail.com"),
};

foreach (var (direction, email) in requests)
{
    var now = DateTime.UtcNow;

    // Dùng SQL động: sender/receiver lấy từ auth_users theo email khi cần
    string sql;
    if (direction == "incoming")
    {
        sql = @"
            INSERT INTO user_friend_requests (id, course_id, sender_user_id, receiver_user_id, status, reward_granted, created_at, updated_at, deleted_at)
            VALUES (gen_random_uuid(), @courseId, (SELECT id FROM auth_users WHERE email = @email), @targetId, 'pending', FALSE, @now, @now, NULL)
            ON CONFLICT (course_id, sender_user_id, receiver_user_id) WHERE deleted_at IS NULL DO NOTHING";
    }
    else
    {
        sql = @"
            INSERT INTO user_friend_requests (id, course_id, sender_user_id, receiver_user_id, status, reward_granted, created_at, updated_at, deleted_at)
            VALUES (gen_random_uuid(), @courseId, @targetId, (SELECT id FROM auth_users WHERE email = @email), 'pending', FALSE, @now, @now, NULL)
            ON CONFLICT (course_id, sender_user_id, receiver_user_id) WHERE deleted_at IS NULL DO NOTHING";
    }

    await using (var cmd = new NpgsqlCommand(sql, conn))
    {
        cmd.Parameters.AddWithValue("courseId", courseId);
        cmd.Parameters.AddWithValue("targetId", targetUserId);
        cmd.Parameters.AddWithValue("email", email);
        cmd.Parameters.AddWithValue("now", now);
        var affected = await cmd.ExecuteNonQueryAsync();
        Console.WriteLine($"OK request: {direction} {email} (inserted={affected})");
    }
}

// 3. Xác nhận
Console.WriteLine("=== user_friend_requests (dev_2) ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT r.status, r.reward_granted, s.email AS sender, rc.email AS receiver
    FROM user_friend_requests r
    JOIN auth_users s ON s.id = r.sender_user_id
    JOIN auth_users rc ON rc.id = r.receiver_user_id
    WHERE r.deleted_at IS NULL
    ORDER BY r.created_at", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var n = 0;
    while (await r.ReadAsync())
    {
        n++;
        Console.WriteLine($"  {r.GetString(0)} | reward={r.GetBoolean(1)} | {r.GetString(2)} -> {r.GetString(3)}");
    }
    Console.WriteLine($"  (found {n} rows)");
}

Console.WriteLine("=== DONE ===");
