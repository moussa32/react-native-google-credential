import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { appName, gitConfig } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      // JSX supported
      title: appName,
    },
    links: [
      {
        type: 'icon',
        url: 'https://www.npmjs.com/package/@pricava/react-native-google-credential',
        text: 'npm',
        label: 'View package on npm',
        icon: <img src="/package-managers/npm.svg" alt="" className="size-5 rounded-md" />,
        external: true,
      },
    ],
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
