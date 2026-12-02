export const privateCredentialPatterns = [
  {
    label: '私钥内容',
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  },
  {
    label: '常见访问令牌',
    pattern:
      /(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|npm_[A-Za-z0-9]{30,}|glpat-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|sk-[A-Za-z0-9_-]{20,})/,
  },
  {
    label: '含凭据的数据库地址',
    pattern:
      /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^:/\s]+:[^@/\s]+@/i,
  },
  {
    label: '包管理器认证配置',
    pattern:
      /(?:^|\n)\s*(?:_authToken|\/\/[^\r\n=]+:_authToken)\s*=\s*(?!\$\{)[^\s#]{8,}/im,
  },
  {
    label: '云服务密钥配置',
    pattern: /(?:^|\n)\s*aws_secret_access_key\s*=\s*[A-Za-z0-9/+=]{30,}/im,
  },
  {
    label: 'Bearer 认证头',
    pattern: /\bAuthorization\s*:\s*Bearer\s+[A-Za-z0-9._~+/=-]{20,}/i,
  },
];
