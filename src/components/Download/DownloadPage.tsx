import { useState, useEffect } from 'react';
import { Box, Tabs, Tab, Badge } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import DownloadIcon from '@mui/icons-material/Download';
import UpdateIcon from '@mui/icons-material/SystemUpdate';
import { useDownloadStore } from '../../store/useDownloadStore';
import { useI18n } from '../../i18n';
import ModelSearch from './ModelSearch';
import DownloadQueue from './DownloadQueue';
import RuntimeUpdate from './RuntimeUpdate';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <Box
      role="tabpanel"
      hidden={value !== index}
      sx={{
        flex: 1,
        overflow: 'hidden',
        display: value === index ? 'flex' : 'none',
        flexDirection: 'column',
      }}
    >
      {value === index && children}
    </Box>
  );
}

export default function DownloadPage() {
  const [tabValue, setTabValue] = useState(0);
  const downloadTasks = useDownloadStore((s) => s.downloadTasks);
  const initListeners = useDownloadStore((s) => s.initListeners);
  const t = useI18n((s) => s.t);

  const activeCount = downloadTasks.filter(
    (t) => t.status === 'downloading' || t.status === 'paused'
  ).length;

  // 初始化事件监听
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    initListeners().then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [initListeners]);

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Tab 切换 */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
        <Tabs
          value={tabValue}
          onChange={(_, newValue) => setTabValue(newValue)}
          variant="fullWidth"
          sx={{
            '& .MuiTab-root': {
              textTransform: 'none',
              minHeight: 48,
            },
          }}
        >
          <Tab
            icon={<SearchIcon sx={{ fontSize: 18 }} />}
            iconPosition="start"
            label={t('models.tab.search')}
          />
          <Tab
            icon={
              <Badge
                badgeContent={activeCount}
                color="primary"
                invisible={activeCount === 0}
              >
                <DownloadIcon sx={{ fontSize: 18 }} />
              </Badge>
            }
            iconPosition="start"
            label={t('download.queue')}
          />
          <Tab
            icon={<UpdateIcon sx={{ fontSize: 18 }} />}
            iconPosition="start"
            label={t('download.tab.update')}
          />
        </Tabs>
      </Box>

      {/* Tab 内容 */}
      <Box sx={{ flex: 1, overflow: 'hidden', p: 2, pt: 1 }}>
        <TabPanel value={tabValue} index={0}>
          <ModelSearch />
        </TabPanel>
        <TabPanel value={tabValue} index={1}>
          <DownloadQueue />
        </TabPanel>
        <TabPanel value={tabValue} index={2}>
          <Box sx={{ overflow: 'auto', height: '100%' }}>
            <RuntimeUpdate />
          </Box>
        </TabPanel>
      </Box>
    </Box>
  );
}
