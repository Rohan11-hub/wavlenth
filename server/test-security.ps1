$ErrorActionPreference = "Stop"
$base = "http://localhost:5000/api"
$ts = [int][DateTimeOffset]::UtcNow.ToUnixTimeSeconds()

function Post($url, $body, $token = $null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    try {
        $r = Invoke-WebRequest $url -Method Post -Body $body -Headers $h -ErrorAction SilentlyContinue
        return [PSCustomObject]@{ Code=$r.StatusCode; Data=($r.Content|ConvertFrom-Json) }
    } catch {
        $code = $_.Exception.Response.StatusCode.value__
        $data = $_.ErrorDetails.Message | ConvertFrom-Json -ErrorAction SilentlyContinue
        return [PSCustomObject]@{ Code=$code; Data=$data }
    }
}
function Get($url, $token) {
    $h = @{"Authorization"="Bearer $token"}
    try {
        $r = Invoke-WebRequest $url -Method Get -Headers $h -ErrorAction SilentlyContinue
        return [PSCustomObject]@{ Code=$r.StatusCode; Data=($r.Content|ConvertFrom-Json) }
    } catch {
        $code = $_.Exception.Response.StatusCode.value__
        $data = $_.ErrorDetails.Message | ConvertFrom-Json -ErrorAction SilentlyContinue
        return [PSCustomObject]@{ Code=$code; Data=$data }
    }
}
function Delete($url, $token) {
    $h = @{"Authorization"="Bearer $token";"Content-Type"="application/json"}
    try {
        $r = Invoke-WebRequest $url -Method Delete -Headers $h -ErrorAction SilentlyContinue
        return [PSCustomObject]@{ Code=$r.StatusCode; Data=($r.Content|ConvertFrom-Json) }
    } catch {
        $code = $_.Exception.Response.StatusCode.value__
        $data = $_.ErrorDetails.Message | ConvertFrom-Json -ErrorAction SilentlyContinue
        return [PSCustomObject]@{ Code=$code; Data=$data }
    }
}

Write-Output "=========================================="
Write-Output " WAVELENGTH SECURITY TEST SUITE"
Write-Output "=========================================="

# ── Test 1: Health ──────────────────────────────────────────
$h = Invoke-RestMethod "$base/health"
$t1 = $h.success -eq $true
Write-Output "[T1] Health check: $(if($t1){'PASS'}else{'FAIL'}) — $($h.message)"

# ── Test 2: Register + JWT ──────────────────────────────────
$reg = Post "$base/auth/register" "{`"name`":`"Sec Test`",`"username`":`"sectest$ts`",`"email`":`"sectest$ts@wl.com`",`"password`":`"TestPass1234`"}"
$t2 = $reg.Code -eq 201 -and $reg.Data.token.Length -gt 100
$tok = $reg.Data.token
Write-Output "[T2] Register + JWT: $(if($t2){'PASS'}else{'FAIL'}) — HTTP $($reg.Code), token length=$($reg.Data.token.Length)"

# ── Test 3: /me validates JWT ───────────────────────────────
$me = Get "$base/auth/me" $tok
$t3 = $me.Code -eq 200 -and $me.Data.user.role -eq 'user'
Write-Output "[T3] JWT /me: $(if($t3){'PASS'}else{'FAIL'}) — HTTP $($me.Code), role=$($me.Data.user.role)"

# ── Test 4: No token → 401 ──────────────────────────────────
$noTok = Get "$base/auth/me" "invalid_token"
$t4 = $noTok.Code -eq 401
Write-Output "[T4] Invalid token rejected: $(if($t4){'PASS'}else{'FAIL'}) — HTTP $($noTok.Code)"

# ── Test 5: Student → admin route → 403 ─────────────────────
$adminReq = Get "$base/admin/stats" $tok
$t5 = $adminReq.Code -eq 403
Write-Output "[T5] Student blocked from admin route: $(if($t5){'PASS'}else{'FAIL'}) — HTTP $($adminReq.Code)"

# ── Test 6: XP inflation → 400 ──────────────────────────────
$xpInf = Post "$base/settings/import" '{"progress":{"xp":999999}}' $tok
$t6 = $xpInf.Code -eq 400
Write-Output "[T6] XP inflation blocked: $(if($t6){'PASS'}else{'FAIL'}) — HTTP $($xpInf.Code): $($xpInf.Data.message)"

# ── Test 7: Streak inflation → 400 ──────────────────────────
$stInf = Post "$base/settings/import" '{"progress":{"streak":9999}}' $tok
$t7 = $stInf.Code -eq 400
Write-Output "[T7] Streak inflation blocked: $(if($t7){'PASS'}else{'FAIL'}) — HTTP $($stInf.Code): $($stInf.Data.message)"

# ── Test 8: Level ignored (always recalculated) ──────────────
$lvl = Post "$base/settings/import" '{"progress":{"xp":0,"streak":0,"level":999}}' $tok
$r8 = Get "$base/settings" $tok
$t8 = $lvl.Code -eq 200 -and $r8.Data.user.level -eq 1
Write-Output "[T8] Level ignored/recalculated: $(if($t8){'PASS'}else{'FAIL'}) — HTTP $($lvl.Code), level after=$($r8.Data.user.level)"

# ── Test 9: Legit import succeeds ───────────────────────────
$legit = Post "$base/settings/import" '{"settings":{"theme":"light","accent":"#FF3333"},"progress":{"xp":0,"streak":0}}' $tok
$t9 = $legit.Code -eq 200 -and $legit.Data.success
Write-Output "[T9] Legitimate import succeeds: $(if($t9){'PASS'}else{'FAIL'}) — HTTP $($legit.Code)"

# ── Test 10: Account deletion cascade ───────────────────────
$reg2 = Post "$base/auth/register" "{`"name`":`"Del`",`"username`":`"delt$ts`",`"email`":`"delt$ts@wl.com`",`"password`":`"TestPass1234`"}"
$tok2 = $reg2.Data.token
$del = Delete "$base/settings/account" $tok2
$t10a = $del.Code -eq 200 -and $del.Data.success
Write-Output "[T10a] Account deleted: $(if($t10a){'PASS'}else{'FAIL'}) — HTTP $($del.Code): $($del.Data.message)"
# Token must now be invalid
$postDel = Get "$base/auth/me" $tok2
$t10b = $postDel.Code -eq 401
Write-Output "[T10b] Deleted user token rejected: $(if($t10b){'PASS'}else{'FAIL'}) — HTTP $($postDel.Code)"

# ── Rate limiter test (5 fails → 429) ───────────────────────
Write-Output "[T11] Auth rate limiter (5 bad logins → block):"
$blocked = $false
for ($i = 1; $i -le 7; $i++) {
    $res = Post "$base/auth/login" '{"email":"rl_test_unique_x9z@nowhere.com","password":"wrong"}'
    if ($res.Code -eq 429) { $blocked = $true; Write-Output "  Blocked at attempt $i — HTTP 429" ; break }
}
Write-Output "[T11] Rate limiter: $(if($blocked){'PASS'}else{'FAIL'})"

# ── Summary ─────────────────────────────────────────────────
Write-Output ""
Write-Output "=========================================="
$allPass = $t1 -and $t2 -and $t3 -and $t4 -and $t5 -and $t6 -and $t7 -and $t8 -and $t9 -and $t10a -and $t10b -and $blocked
Write-Output "RESULT: $(if($allPass){'ALL TESTS PASSED'}else{'SOME TESTS FAILED'})"
Write-Output "=========================================="
