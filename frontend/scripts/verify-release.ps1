param([switch]$RequireSignature)

$ErrorActionPreference = 'Stop'
$version = (Get-Content "$PSScriptRoot/../package.json" -Raw | ConvertFrom-Json).version
$dist = "$PSScriptRoot/../dist-electron"
$installer = Get-AuthenticodeSignature -LiteralPath "$dist/HiJot.Setup.$version.exe"
$app = Get-AuthenticodeSignature -LiteralPath "$dist/win-unpacked/HiJot.exe"

if ($RequireSignature) {
    if ($installer.Status -ne 'Valid' -or $app.Status -ne 'Valid') {
        throw "Windows 签名验证失败：安装包 $($installer.Status)，应用 $($app.Status)"
    }
    if ($installer.SignerCertificate.Thumbprint -ne $app.SignerCertificate.Thumbprint) {
        throw '安装包与应用的签名证书不一致'
    }
    $publisher = $installer.SignerCertificate.GetNameInfo('SimpleName', $false)
    if (!$publisher) { throw '证书缺少发布者名称' }
    node "$PSScriptRoot/verify-release.js" "$publisher"
} else {
    if ($installer.Status -ne 'NotSigned' -or $app.Status -ne 'NotSigned') {
        throw '安装包或应用的签名与未签名构建模式不一致'
    }
    node "$PSScriptRoot/verify-release.js"
}
if ($LASTEXITCODE -ne 0) { throw '更新清单验证失败' }
