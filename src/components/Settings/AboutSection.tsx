import {
  Card,
  CardContent,
  Typography,
  Box,
  Divider,
  Stack,
  Link,
  Chip,
} from '@mui/material';
import GitHubIcon from '@mui/icons-material/GitHub';
import LanguageIcon from '@mui/icons-material/Language';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { matrixStyles } from '../../theme';
import UpdateChecker from './UpdateChecker';

const techStack = [
  { label: 'Tauri 2', color: 'primary' },
  { label: 'React 18', color: 'info' },
  { label: 'TypeScript', color: 'info' },
  { label: 'MUI v9', color: 'secondary' },
  { label: 'Zustand', color: 'warning' },
  { label: 'llama.cpp', color: 'success' },
  { label: 'Hugging Face', color: 'success' },
] as const;

export default function AboutSection() {
  const t = useI18n((s) => s.t);
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
          {t('about.title')}
        </Typography>
        <Divider sx={{ mb: 2 }} />

        <Stack spacing={2.5}>
          {/* 应用信息 */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box
              component="img"
              src="/logo.png"
              alt="UnioLLM"
              sx={{
                width: 64,
                height: 64,
                borderRadius: 2,
                filter: isMatrix ? `drop-shadow(0 0 8px ${matrixStyles.greenGlowStrong})` : 'none',
              }}
            />
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                UnioLLM
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('about.version')}: 0.1.0
              </Typography>
            </Box>
          </Box>

          {/* 描述 */}
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.8 }}>
            {t('about.description')}
          </Typography>

          {/* 官网 */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LanguageIcon fontSize="small" color="action" />
            <Link
              href="https://www.uniollm.com"
              target="_blank"
              rel="noopener"
              underline="hover"
              variant="body2"
            >
              www.uniollm.com
            </Link>
          </Box>

          {/* GitHub */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <GitHubIcon fontSize="small" color="action" />
            <Link
              href="https://github.com/uniollm/uniollm"
              target="_blank"
              rel="noopener"
              underline="hover"
              variant="body2"
            >
              {t('about.github')}
            </Link>
          </Box>

          {/* 技术栈 */}
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {t('about.techStack')}
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {techStack.map((tech) => (
                <Chip
                  key={tech.label}
                  label={tech.label}
                  size="small"
                  color={tech.color as 'primary' | 'info' | 'secondary' | 'warning' | 'success'}
                  variant="outlined"
                />
              ))}
            </Box>
          </Box>

          {/* 版本检查 */}
          <Divider />
          <UpdateChecker />

          {/* 版权 */}
          <Divider />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>
            {t('about.copyright')}
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}
