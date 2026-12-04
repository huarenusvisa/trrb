import { Stack, useLocalSearchParams } from 'expo-router';
import { WebPortalScreen } from '../src/components/WebPortalScreen';
import { knowledgePortalUrl, knowledgePortals, type KnowledgePortal } from '../src/navigation/knowledge-portals';
import { useI18n } from '../src/i18n/I18nProvider';

const titles = {
  topics: 'home.moreTopics', trump: 'home.topicTrumpTitle', xi: 'home.topicXiTitle', election: 'home.topicElectionTitle',
  taiwan: 'home.topicTaiwanTitle', bia: 'home.topicBiaTitle',
  legal: 'home.portalLegalTitle', immigration: 'home.portalImmigrationTitle',
} as const satisfies Record<KnowledgePortal, string>;

export default function KnowledgeScreen() {
  const { kind, item } = useLocalSearchParams<{ kind?: string; item?: string }>();
  const { t } = useI18n();
  const portal = kind && Object.prototype.hasOwnProperty.call(knowledgePortals, kind) ? kind as KnowledgePortal : 'immigration';
  const title = t(titles[portal]);
  return <>
    <Stack.Screen options={{ headerShown: true, title }} />
    <WebPortalScreen key={`${portal}:${item || ''}`} screenTestID={`screen-knowledge-${portal}`} webViewTestID={`${portal}-knowledge-webview`} brand={title} url={knowledgePortalUrl(portal, item)} allowedHosts={['trrb.net']} loadingText={title} errorTitle={title} errorBody={t('judgePortal.errorBody')} />
  </>;
}
