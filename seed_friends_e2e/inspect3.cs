// inspect3.cs - dev_2: toàn bộ user + provider + profiles
#:package Npgsql@10.0.0
using Npgsql;

var cs = "Host=165.101.47.167;Port=5432;Database=lingthu_game_dev_2;Username=lingthu_ct;Password=L!ng7hu#202^";
await using var conn = new NpgsqlConnection(cs);
await conn.OpenAsync();

Console.WriteLine("=== total auth_users ===");
await using (var cmd = new NpgsqlCommand("SELECT count(*) FROM auth_users", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{ while (await r.ReadAsync()) Console.WriteLine($"  count={r.GetInt64(0)}"); }

Console.WriteLine("=== all auth_users ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT id, email, full_name, is_active, deleted_at IS NOT NULL FROM auth_users
    ORDER BY created_at", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var n = 0;
    while (await r.ReadAsync()) { n++; Console.WriteLine($"  {r.GetGuid(0)} | {r.GetString(1)} | {r.GetString(2)} | active={r.GetBoolean(3)} | del={r.GetBoolean(4)}"); }
    if (n == 0) Console.WriteLine("  (none)");
}

Console.WriteLine("=== auth_user_providers (Google) ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT p.user_id, u.email, p.provider_name, p.provider_user_id
    FROM auth_user_providers p JOIN auth_users u ON u.id = p.user_id
    WHERE p.provider_name = 'Google'
    ORDER BY p.provider_user_id", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var n = 0;
    while (await r.ReadAsync()) { n++; Console.WriteLine($"  user={r.GetGuid(0)} | {r.GetString(1)} | provider={r.GetString(2)} | sub={r.GetString(3)}"); }
    if (n == 0) Console.WriteLine("  (none)");
}

Console.WriteLine("=== all user_game_profiles ===");
await using (var cmd = new NpgsqlCommand(@"
    SELECT user_id, course_id, level FROM user_game_profiles ORDER BY user_id", conn))
await using (var r = await cmd.ExecuteReaderAsync())
{
    var n = 0;
    while (await r.ReadAsync()) { n++; Console.WriteLine($"  user={r.GetGuid(0)} | course={r.GetGuid(1)} | lv={r.GetInt32(2)}"); }
    if (n == 0) Console.WriteLine("  (none)");
}

Console.WriteLine("=== DONE ===");
