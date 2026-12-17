# Chuyển API key từ LingThu (encrypted, hardcoded key) sang KanjiHero (encrypted, dev key)
# Output: encrypted KanjiHero dev — KHÔNG in plaintext ra terminal.
$ErrorActionPreference = 'Stop'

function Get-CryptoKeys($secret) {
  $bytes = [Text.Encoding]::UTF8.GetBytes($secret)
  $key = New-Object byte[] 32
  $copyLen = [Math]::Min($bytes.Length, 32)
  [Array]::Copy($bytes, 0, $key, 0, $copyLen)
  for ($i = $bytes.Length; $i -lt 32; $i++) { $key[$i] = 0x4B }
  $hmac = New-Object byte[] 32
  [Array]::Copy($key, $hmac, 32)
  [Array]::Reverse($hmac)
  return @{ Key = $key; HmacKey = $hmac }
}

function Invoke-Encrypt($plain, $key, $hmacKey) {
  $aes = [System.Security.Cryptography.Aes]::Create()
  $aes.Key = $key
  $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
  $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
  $aes.GenerateIV()
  $enc = $aes.CreateEncryptor()
  $plainBytes = [Text.Encoding]::UTF8.GetBytes($plain)
  $cipher = $enc.TransformFinalBlock($plainBytes, 0, $plainBytes.Length)
  $payload = New-Object byte[] (1 + 16 + $cipher.Length)
  $payload[0] = 1
  [Array]::Copy($aes.IV, 0, $payload, 1, 16)
  [Array]::Copy($cipher, 0, $payload, 17, $cipher.Length)
  $hmac = New-Object System.Security.Cryptography.HMACSHA256
  $hmac.Key = $hmacKey
  $mac = $hmac.ComputeHash($payload)
  $result = New-Object byte[] ($payload.Length + 32)
  [Array]::Copy($payload, 0, $result, 0, $payload.Length)
  [Array]::Copy($mac, 0, $result, $payload.Length, 32)
  return [Convert]::ToBase64String($result)
}

function Invoke-Decrypt($cipherText, $key, $hmacKey) {
  $raw = [Convert]::FromBase64String($cipherText)
  $payloadLen = $raw.Length - 32
  $payload = New-Object byte[] $payloadLen
  [Array]::Copy($raw, 0, $payload, 0, $payloadLen)
  $mac = New-Object byte[] 32
  [Array]::Copy($raw, $payloadLen, $mac, 0, 32)
  $hmac = New-Object System.Security.Cryptography.HMACSHA256
  $hmac.Key = $hmacKey
  $calc = $hmac.ComputeHash($payload)
  for ($i = 0; $i -lt 32; $i++) { if ($calc[$i] -ne $mac[$i]) { throw "HMAC mismatch" } }
  $iv = New-Object byte[] 16
  [Array]::Copy($payload, 1, $iv, 0, 16)
  $cipher = New-Object byte[] ($payloadLen - 17)
  [Array]::Copy($payload, 17, $cipher, 0, $cipher.Length)
  $aes = [System.Security.Cryptography.Aes]::Create()
  $aes.Key = $key
  $aes.IV = $iv
  $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
  $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
  $dec = $aes.CreateDecryptor()
  $plain = $dec.TransformFinalBlock($cipher, 0, $cipher.Length)
  return [Text.Encoding]::UTF8.GetString($plain)
}

# LingThu hardcoded keys (StringCrypto static readonly)
$lingKey = [Convert]::FromBase64String("o2V7sQYt8yQxZ7a2R9J8mJ5rUe7tZrQ0lB1s2d3f4g5=")
$lingHmac = [Convert]::FromBase64String("Zx2mN1pQ3rS4tU5vW6xY7zA8bC9dE0fG1hI2jK3lM4o=")

# KanjiHero dev key (appsettings.Development.json -> Encryption:SecretKey)
$kh = Get-CryptoKeys "kanjihero_dev_encryption_secret_key_32chars"

$items = @(
  @{ Name = 'DeepSeek'; Enc = 'AdOAdL2V9VYbRxul86XyUDsO+oJFc2bL77tZ2dYfyg7NAocUJM/N7lGFLtDTAg1T4BpsQie+Vek0nabtCuZU0a9lBuamLZKA1Pi83jY55goxGREEFU0ThTj6T5pdFXBbjA==' },
  @{ Name = 'GoogleTTS_dev'; Enc = 'AeCzACmeMcbjVt2x2m813kkX8TK6ecYpUN/sB71YIu346oaxpC0L1Q2C5kWylnapL1GNvwnh39y1JG3/CBeNixTrh9b7c6L6pFfH33EOZ8bq6SEeOJotRBqOYx/Xfj10VQ==' },
  @{ Name = 'GoogleTTS_base'; Enc = 'ATq5oMvHf7TVAAQVUJzOSdg9QQVlNe2FCHG6e5YRL6QHnh9anBvoZZWLf1eJ+djwwJQY0k8G2kqklMZrP/+smbWSkf5ziQmuNMmOpguCrJ8uW5laCEkidTIubIsyW9h1bg==' }
)

foreach ($item in $items) {
  $plain = Invoke-Decrypt $item.Enc $lingKey $lingHmac
  $encrypted = Invoke-Encrypt $plain $kh.Key $kh.HmacKey
  $masked = $plain.Substring(0, [Math]::Min(8, $plain.Length)) + '...' + $plain.Substring([Math]::Max(0, $plain.Length - 4))
  Write-Output "=== $($item.Name) ==="
  Write-Output "len=$($plain.Length) masked=$masked"
  Write-Output $encrypted
}
