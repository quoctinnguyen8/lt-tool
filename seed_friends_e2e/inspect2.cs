// inspect2.cs - kiểm tra DB lingthu_game_dev_2: user, course, bảng friends
#:package Npgsql@10.0.0
using Npgsql;

var cs = "Host=165.101.47.167;Port=5432;Database=lingthu_game_dev_2;Username=lingthu_ct;Password=L!ng7hu#202^";
await using var conn = new NpgsqlConnection(cs);
await conn.OpenAsync();

Console.WriteLine("=== target user ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT id, email, full_name, is_active, deleted_at FROM auth_users
    WHERE id = '019fcdae-d17b-7497-9ce8-a9b4eacfb566'", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    while (await r.ReadAsync())
        Console.WriteLine($"  {r.GetGuid(0)} | {r.GetString(1)} | {r.GetString(2)} | active={r.GetBoolean(3)} | del={(r.IsDBNull(4) ? "null" : "yes")}");
}

Console.WriteLine("=== friend tables exist? ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN
    ('user_friend_codes','user_friend_requests','user_friendships')
    ORDER BY table_name", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var found = 0;
    while (await r.ReadAsync()) { found++; Console.WriteLine($"  {r.GetString(0)}"); }
    if (found == 0) Console.WriteLine("  (KHÔNG CÓ - cần migration)");
}

Console.WriteLine("=== user_friend_requests columns (nếu có) ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT column_name, data_type, is_nullable FROM information_schema.columns
    WHERE table_schema='public' AND table_name='user_friend_requests' ORDER BY ordinal_position", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var found = 0;
    while (await r.ReadAsync())
    {
        found++;
        Console.WriteLine($"  {r.GetString(0)}: {r.GetString(1)} null={r.GetString(2)}");
    }
    if (found == 0) Console.WriteLine("  (table không tồn tại)");
}

Console.WriteLine("=== active courses (dev_2) ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT id, title, is_active FROM game_courses ORDER BY created_at LIMIT 10", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var found = 0;
    while (await r.ReadAsync())
    {
        found++;
        Console.WriteLine($"  {r.GetGuid(0)} | {r.GetString(1)} | active={r.GetBoolean(2)}");
    }
    if (found == 0) Console.WriteLine("  (none)");
}

Console.WriteLine("=== other users (dev_2, non-test, lấy 10) ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT id, email, full_name FROM auth_users
    WHERE id != '019fcdae-d17b-7497-9ce8-a9b4eacfb566'
    ORDER BY created_at LIMIT 10", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var found = 0;
    while (await r.ReadAsync())
    {
        found++;
        Console.WriteLine($"  {r.GetGuid(0)} | {r.GetString(1)} | {r.GetString(2)}");
    }
    if (found == 0) Console.WriteLine("  (none)");
}

// User đã có profile course nào?
Console.WriteLine("=== target user profiles ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT user_id, course_id, level, selected_pet_id FROM user_game_profiles
    WHERE user_id = '019fcdae-d17b-7497-9ce8-a9b4eacfb566'", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var found = 0;
    while (await r.ReadAsync())
    {
        found++;
        var pet = r.IsDBNull(3) ? "null" : r.GetGuid(3).ToString();
        Console.WriteLine($"  user={r.GetGuid(0)} | course={r.GetGuid(1)} | lv={r.GetInt32(2)} | pet={pet}");
    }
    if (found == 0) Console.WriteLine("  (chưa có profile)");
}

Console.WriteLine("=== DONE ===");
