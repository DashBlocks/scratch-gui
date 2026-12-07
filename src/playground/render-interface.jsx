/**
 * Copyright (C) 2021 Thomas Weber
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3 as
 * published by the Free Software Foundation.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import classNames from 'classnames';
import PropTypes from 'prop-types';
import React, {useEffect, useState} from 'react';
import {connect} from 'react-redux';
import {compose} from 'redux';
import {
    FormattedMessage,
    FormattedDate,
    FormattedTime,
    FormattedRelative,
    defineMessages,
    injectIntl,
    intlShape
} from 'react-intl';
import {getIsLoading} from '../reducers/project-state.js';
import AppStateHOC from '../lib/app-state-hoc.jsx';
import ErrorBoundaryHOC from '../lib/error-boundary-hoc.jsx';
import TWProjectMetaFetcherHOC from '../lib/tw-project-meta-fetcher-hoc.jsx';
import TWStateManagerHOC from '../lib/tw-state-manager-hoc.jsx';
import SBFileUploaderHOC from '../lib/sb-file-uploader-hoc.jsx';
import TWPackagerIntegrationHOC from '../lib/tw-packager-integration-hoc.jsx';
import SettingsStore from '../addons/settings-store-singleton';
import '../lib/tw-fix-history-api';
import GUI from './render-gui.jsx';
import MenuBar from '../components/menu-bar/menu-bar.jsx';
import ProjectInput from '../components/tw-project-input/project-input.jsx';
import FeaturedProjects from '../components/tw-featured-projects/featured-projects.jsx';
import Description from '../components/tw-description/description.jsx';
import BrowserModal from '../components/browser-modal/browser-modal.jsx';
import DashWelcomeModal from '../containers/dash-welcome-modal.jsx';
import StageFooter from '../components/dash-stage-footer/stage-footer.jsx';
import Comments from '../components/dash-comments/comments.jsx';
import FramedAvatar from '../components/dash-framed-avatar/framed-avatar.jsx';
import CloudVariableBadge from '../containers/tw-cloud-variable-badge.jsx';
import {isBrowserSupported} from '../lib/tw-environment-support-prober';
import AddonChannels from '../addons/channels';
import {loadServiceWorker} from './load-service-worker';
import runAddons from '../addons/entry';
import InvalidEmbed from '../components/tw-invalid-embed/invalid-embed.jsx';
import {APP_NAME} from '../lib/brand.js';
import {Tab, Tabs, TabList, TabPanel} from 'react-tabs';
import * as tabStyles from 'react-tabs/style/react-tabs.css';
import TWRenderRecoloredImage from '../lib/tw-recolor/render.jsx';
import {requestDashApi} from '../lib/dash-api.js';
import Spinner from '../components/spinner/spinner.jsx';
import Button from '../components/button/button.jsx';
import BufferedInputHOC from '../components/forms/buffered-input-hoc.jsx';
import Input from '../components/forms/input.jsx';
const BufferedInput = BufferedInputHOC(Input);

import aboutIcon from '!../lib/tw-recolor/build!./icons/icon--about.svg';
import unsharedIcon from '!../lib/tw-recolor/build!./icons/icon--unshared.svg';
import cloudIcon from '!../lib/tw-recolor/build!./icons/icon--cloud.svg';
import descriptionIcon from '!../lib/tw-recolor/build!./icons/icon--description.svg';
import whatsNewIcon from '!../lib/tw-recolor/build!./icons/icon--whatsnew.svg';

import * as styles from './interface.css';
import Loader from '../components/loader/loader.jsx';
import {NewYearMode, isNewYearMode} from '../components/dash-new-year-mode/new-year-mode.jsx';

const isInvalidEmbed = window.parent !== window;

// Browser support is not perfect yet
const relativeTimeSupported = () => typeof Intl !== 'undefined' && typeof Intl.RelativeTimeFormat !== 'undefined';

const handleClickAddonSettings = addonId => {
    // addonId might be a string of the addon to focus on, undefined, or an event (treat like undefined)
    const path = /* process.env.ROUTING_STYLE === 'wildcard' ?*/ 'addons';
    const url = `${process.env.ROOT}${path}${typeof addonId === 'string' ? `#${addonId}` : ''}`;
    window.open(url);
};

const messages = defineMessages({
    defaultTitle: {
        defaultMessage: 'More cool stuff for editor',
        description: 'Title of homepage',
        id: 'dash.guiDefaultTitle'
    },
    hoverText: {
        defaultMessage: '{title} by {author}',
        description: 'Displayed when hovering on a project',
        id: 'tw.studioview.hoverText'
    },
    descriptionInputPlaceholder: {
        id: 'dash.project.description.inputPlaceholder',
        description: 'Placeholder for the project description input when blank',
        defaultMessage: 'What is this project about?'
    }
});

const tabClassNames = {
    tabs: styles.tabs,
    tab: classNames(tabStyles.reactTabsTab, styles.tab),
    tabList: classNames(tabStyles.reactTabsTabList, styles.tabList),
    tabPanel: classNames(tabStyles.reactTabsTabPanel, styles.tabPanel),
    tabPanelSelected: classNames(tabStyles.reactTabsTabPanelSelected, styles.isSelected),
    tabSelected: classNames(tabStyles.reactTabsTabSelected, styles.isSelected),
    tabDisabled: styles.isDisabled
};

const WrappedMenuBar = compose(
    SBFileUploaderHOC,
    TWPackagerIntegrationHOC
)(MenuBar);

if (AddonChannels.reloadChannel) {
    AddonChannels.reloadChannel.addEventListener('message', () => {
        location.reload();
    });
}

if (AddonChannels.changeChannel) {
    AddonChannels.changeChannel.addEventListener('message', e => {
        SettingsStore.setStoreWithVersionCheck(e.data);
    });
}

const RenderLoader = () => {
    const [pageNotLoaded, setPageNotLoaded] = useState(true);

    useEffect(() => {
        const handleLoad = () => {
            setPageNotLoaded(false);
        };

        if (document.readyState === 'complete') {
            setPageNotLoaded(false);
        } else {
            window.addEventListener('load', handleLoad);
        }

        return () => {
            window.removeEventListener('load', handleLoad);
        };
    }, []);

    return pageNotLoaded ? (
        <Loader
            isFullScreen
            messageId="dash.loader.loadingPage"
        />
    ) : null;
};

const RenderWelcomeModal = () => {
    const [isOpen, setIsOpen] = React.useState(false);

    const handleOnOpen = () => {
        setIsOpen(true);
    };

    const handleOnClose = () => {
        setIsOpen(false);
    };

    return (
        <>
            <a
                // eslint-disable-next-line react/jsx-no-bind
                onClick={handleOnOpen}
            >
                <FormattedMessage
                    defaultMessage="Welcome Modal"
                    description="Link to open welcome modal"
                    id="dash.home.welcomeModal"
                />
            </a>
            {/* eslint-disable-next-line react/jsx-no-bind */}
            {isOpen && <DashWelcomeModal onClose={handleOnClose} />}
        </>
    );
};

const RenderVersion = () => {
    const [version, setVersion] = React.useState();

    const fetchVersion = () => {
        fetch('https://api.github.com/repos/DashBlocks/dashblocks.github.io/commits')
            .then(response => response.json())
            .then(data => {
                const latestCommit = data[0];
                const matchedVersion = latestCommit.commit.message.match(/^(\[(\d+(\.\d+)*)\])/);
                setVersion((matchedVersion && matchedVersion.length > 2) ? matchedVersion[2] : null);
            });
    };

    useEffect(() => {
        fetchVersion();
    }, []);

    return (
        <div className={styles.footerText}>
            <div className={styles.commitVersion}>
                {window.location.href.startsWith('https://dashblocks.org/scratch-gui') ? 'Dev' : (version ? `v${version}` : '?')}
            </div>
        </div>
    );
};

runAddons();

const Footer = () => (
    <footer className={styles.footer}>
        <div className={styles.footerContent}>
            <RenderVersion />

            <div className={styles.footerText}>
                <FormattedMessage
                    // eslint-disable-next-line max-len
                    defaultMessage="{APP_NAME} is not affiliated with Scratch, the Scratch Team, or the Scratch Foundation."
                    description="Disclaimer that the app is not connected to Scratch"
                    id="tw.footer.disclaimer"
                    values={{
                        APP_NAME
                    }}
                />
            </div>

            <div className={styles.footerText}>
                <FormattedMessage
                    // eslint-disable-next-line max-len
                    defaultMessage="Scratch is a project of the Scratch Foundation. It is available for free at {scratchDotOrg}."
                    description="A disclaimer that Scratch requires when referring to Scratch. {scratchDotOrg} is a link with text 'https://scratch.org/'"
                    id="tw.footer.scratchDisclaimer"
                    values={{
                        scratchDotOrg: (
                            <a
                                href="https://scratch.org/"
                                target="_blank"
                                rel="noreferrer"
                            >
                                {'https://scratch.org/'}
                            </a>
                        )
                    }}
                />
            </div>

            <div className={styles.footerText}>
                <FormattedMessage
                    // eslint-disable-next-line max-len
                    defaultMessage="{APP_NAME} is based on Scratch, TurboWarp and other mods, but not affiliated with these mods. TurboWarp is available for free at: {turbowarpDotOrg}."
                    description="Disclaimer that Dash is based on Scratch and TurboWarp and other mods."
                    id="dash.footer.basedOnDisclaimer"
                    values={{
                        APP_NAME,
                        turbowarpDotOrg: (
                            <a
                                href="https://turbowarp.org/"
                                target="_blank"
                                rel="noreferrer"
                            >
                                {'https://turbowarp.org/'}
                            </a>
                        )
                    }}
                />
            </div>

            <div className={styles.footerColumns}>
                <div className={styles.footerSection}>
                    <RenderWelcomeModal />
                    <a href="credits">
                        <FormattedMessage
                            defaultMessage="Credits"
                            description="Credits link in footer"
                            id="tw.footer.credits"
                        />
                    </a>
                    <a href="support">
                        <FormattedMessage
                            defaultMessage="Support"
                            description="Donation link in footer"
                            id="dash.footer.support"
                        />
                    </a>
                </div>
                <div className={styles.footerSection}>
                    <a href="https://dashblocks.org/desktop">
                        {/* Do not translate */}
                        {'Dash Desktop'}
                    </a>
                    <a href="https://dashblocks.org/packager">
                        {/* Do not translate */}
                        {'Dash Packager'}
                    </a>
                    <a href="https://dashblocks.org/docs/embedding">
                        <FormattedMessage
                            defaultMessage="Embedding"
                            description="Link in footer to embedding documentation for embedding link"
                            id="tw.footer.embed"
                        />
                    </a>
                    <a href="https://dashblocks.org/docs/url-parameters">
                        <FormattedMessage
                            defaultMessage="URL Parameters"
                            description="Link in footer to URL parameters documentation"
                            id="tw.footer.parameters"
                        />
                    </a>
                    <a href="https://dashblocks.org/docs/">
                        <FormattedMessage
                            defaultMessage="Documentation"
                            description="Link in footer to additional documentation"
                            id="tw.footer.documentation"
                        />
                    </a>
                </div>
                <div className={styles.footerSection}>
                    {/* <a href="https://scratch.mit.edu/discuss/topic/879252/">
                        <FormattedMessage
                            defaultMessage="Our Forum"
                            description="Link to Dash's forum in Scratch"
                            id="dash.home.forum"
                        />
                    </a> */}
                    <a href="user#DashBlocks">
                        <FormattedMessage
                            defaultMessage="Feedback & Bugs"
                            description="Link to feedback/bugs page"
                            id="tw.feedback"
                        />
                    </a>
                    <a href="https://github.com/DashBlocks/">
                        <FormattedMessage
                            defaultMessage="Source Code"
                            description="Link to source code"
                            id="tw.code"
                        />
                    </a>
                    <a href="privacy">
                        <FormattedMessage
                            defaultMessage="Privacy Policy"
                            description="Link to privacy policy"
                            id="tw.privacy"
                        />
                    </a>
                    <a href="tos">
                        <FormattedMessage
                            defaultMessage="Terms of Service"
                            description="Link to terms of service"
                            id="dash.tos"
                        />
                    </a>
                </div>
            </div>
        </div>
    </footer>
);

// eslint-disable-next-line react/prop-types
const WhatsHappening = ({intl}) => {
    const [actions, setActions] = useState([]);
    const [limit, _] = useState(10);
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(true);
    const [loadMoreButtonDisabled, setLoadMoreButtonDisabled] = useState(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState();

    const fetchActivity = async currentOffset => {
        setLoadMoreButtonDisabled(true);
        try {
            const res = await requestDashApi(`/session/activity?limit=${limit}&offset=${currentOffset}`, {
                credentials: 'include'
            });
            
            if (!res.ok) {
                setHasMore(false);
                setError('Failed to fetch activity');
                setLoadMoreButtonDisabled(false);
                setLoading(false);
                return;
            }
            
            const data = await res.json();
            if (!data.ok) {
                setHasMore(false);
                setError(data.error);
                setLoadMoreButtonDisabled(false);
                setLoading(false);
                return;
            }

            setActions(prevActions => [...prevActions, ...data.activity]);
            setHasMore(data.activity.length === limit);
        } catch (err) {
            setError('Failed to fetch activity');
            setHasMore(false);
        } finally {
            setLoadMoreButtonDisabled(false);
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchActivity(0);
    }, []);

    const getActionContent = action => {
        switch (action.type) {
        case 'shared-project':
            return (
                <FormattedMessage
                    defaultMessage="{user} shared project {project}"
                    description="Displayed when someone shared project"
                    id="dash.home.whatsHappening.sharedProject"
                    values={{
                        user: <a href={`user#${action.author.id}`}>{action.author.username}</a>,
                        project: <a href={`/#${action.project.id}`}>{action.project.name}</a>
                    }}
                />
            );
        case 'fired-project':
            return (
                <FormattedMessage
                    defaultMessage="{user} fired project {project}"
                    description="Displayed when someone fired project"
                    id="dash.home.whatsHappening.firedProject"
                    values={{
                        user: <a href={`user#${action.author.id}`}>{action.author.username}</a>,
                        project: <a href={`/#${action.project.id}`}>{action.project.name}</a>
                    }}
                />
            );
        case 'followed-user':
            return (
                <FormattedMessage
                    defaultMessage="{user} followed {target}"
                    description="Displayed when someone followed someone"
                    id="dash.home.whatsHappening.followedUser"
                    values={{
                        user: <a href={`user#${action.author.id}`}>{action.author.username}</a>,
                        target: <a href={`user#${action.user.id}`}>{action.user.username}</a>
                    }}
                />
            );
        default:
            return (
                <FormattedMessage
                    defaultMessage="Unknown action type"
                    description="Displayed when there is an unknown action"
                    id="dash.home.whatsHappening.unknown"
                />
            );
        }
    };

    // eslint-disable-next-line react/jsx-no-literals
    if (loading && actions.length === 0) return <div>Loading...</div>;
    // eslint-disable-next-line react/jsx-no-literals
    if (error && actions.length === 0) return <div>An error occured: {error}</div>;

    return (
        <div className={styles.actionsGrid}>
            {actions.length > 0 ? actions.map((action, index) => (
                <div
                    key={index}
                    className={styles.actionContent}
                >
                    <FramedAvatar
                        // eslint-disable-next-line max-len
                        avatarSrc={`https://api.dashblocks.org/users/avatars/${action.author.profile.avatarId}`}
                        avatarClassName={styles.actionAvatar}
                        className={styles.actionAvatarContainer}
                        frameId={action.author.profile.avatarFrame}
                    />
                    {getActionContent(action)}
                    <div className={styles.actionDate}>
                        <FormattedMessage
                            defaultMessage="{date}"
                            description="Displayed date for the action"
                            id="dash.messages.date"
                            values={{
                                date: (action.date ? new Date(action.date) : null) ?
                                    relativeTimeSupported() ?
                                        (
                                            <span
                                                title={
                                                    // eslint-disable-next-line react/prop-types, max-len
                                                    `${intl.formatDate(new Date(action.date))}, ${intl.formatTime(new Date(action.date))}`
                                                }
                                            >
                                                <FormattedRelative value={action.date} />
                                            </span>
                                        ) :
                                        (<FormattedDate value={new Date(action.date)} />) :
                                    '?'
                            }}
                        />
                    </div>
                </div>
            )) : (
                <FormattedMessage
                    defaultMessage="Follow someone to see their recent actions here"
                    description="Message displayed when there are no actions to show"
                    id="dash.home.whatsHappening.noActions"
                />
            )}
            {hasMore && (
                <Button
                    className={styles.loadMoreButton}
                    disabled={loadMoreButtonDisabled}
                    // eslint-disable-next-line react/jsx-no-bind
                    onClick={() => {
                        const newOffset = offset + limit;
                        setOffset(newOffset);
                        fetchActivity(newOffset);
                    }}
                >
                    {loadMoreButtonDisabled ? (
                        <Spinner
                            className={styles.spinner}
                            small
                        />
                    ) : (
                        <FormattedMessage
                            defaultMessage="Load more"
                            description="Button text for loading more actions"
                            id="dash.messages.loadMore"
                        />
                    )}
                </Button>
            )}
        </div>
    );
};

const WhatsNew = () => {
    const [commits, setCommits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState();

    useEffect(() => {
        fetch('https://api.github.com/repos/DashBlocks/dashblocks.github.io/commits')
            .then(response => response.json())
            .then(data => {
                setCommits(data.slice(0, 10));
                setLoading(false);
            })
            .catch(err => {
                setError(err);
                setLoading(false);
            });
    }, []);

    // eslint-disable-next-line react/jsx-no-literals
    if (loading) return <div>Loading...</div>;
    // eslint-disable-next-line react/jsx-no-literals
    if (error) return <div>An error occured</div>;

    return (
        <div className={styles.commitsContainer}>
            {commits.map(commit => {
                const createdDate = new Date(commit.commit.committer.date);
                const matchedMsg = commit.commit.message.match(/^(\[(\d+(\.\d+)*)\])?(.*)$/);
                return (
                    <a
                        key={commit.sha}
                        href={commit.html_url}
                        className={styles.commitLink}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <div className={styles.commitItem}>
                            <div className={styles.commitMessage}>
                                {matchedMsg[2] && <span className={styles.commitVersion}>
                                    {`v${matchedMsg[2]}`}
                                </span>}
                                {matchedMsg[4]}
                            </div>
                            <div>
                                {relativeTimeSupported() && (
                                    <span>
                                        <FormattedRelative value={createdDate} />
                                        {' ('}
                                    </span>
                                )}
                                <FormattedDate value={createdDate} />
                                {', '}
                                <FormattedTime value={createdDate} />
                                {relativeTimeSupported() && ')'}
                            </div>
                        </div>
                    </a>
                );
            })}
        </div>
    );
};

class Interface extends React.PureComponent {
    constructor (props) {
        super(props);
        this.handleUpdateProjectTitle = this.handleUpdateProjectTitle.bind(this);
        this.handleChangeProjectDescription = this.handleChangeProjectDescription.bind(this);
        this.state = {
            activeTabIndex: 0,
            parentProjectMetadata: null,
            projectStats: null,
            projectForks: [],
            projectStudios: [],
            featuredStudios: [],
            featuredProjects: [],
            latestProjects: [],
            descriptionOverride: null,
            descriptionSaving: false
        };
    }
    componentDidMount () {
        this.fetchProject();
        this.fetchProjectRelatedContent();
    }
    componentDidUpdate (prevProps) {
        if (prevProps.isLoading && !this.props.isLoading) {
            loadServiceWorker();
        }
        if (prevProps.projectId !== this.props.projectId) {
            this.fetchProject();
        }
        if (
            prevProps.projectId !== this.props.projectId ||
            prevProps.isPlayerOnly !== this.props.isPlayerOnly
        ) {
            this.fetchProjectRelatedContent();
        }
    }
    handleUpdateProjectTitle (title, isDefault) {
        if (isDefault || !title) {
            document.title = `${APP_NAME} - ${this.props.intl.formatMessage(messages.defaultTitle)}`;
        } else {
            document.title = `${title} - ${APP_NAME}`;
        }
    }
    async fetchProject () {
        const projectId = this.props.projectId;
        this.setState({
            parentProjectMetadata: null,
            projectStats: null
        });
        if (!projectId || projectId === '0' || projectId.startsWith('s')) return;

        try {
            let response = await requestDashApi(`/projects/${projectId}`);
            // eslint-disable-next-line prefer-const
            let data = await response.json();
            if (!data || !data.ok) {
                throw new Error(data?.error || 'Project metadata fetch failed');
            }
            const project = data.project;
            let parentProjectMetadata = null;
            if (project.parentId) {
                response = await requestDashApi(`/projects/${project.parentId}`);
                const parentData = await response.json();
                if (!parentData || !parentData.ok) {
                    throw new Error(data?.error || 'Parent project metadata fetch failed');
                }
                parentProjectMetadata = parentData.project;
            }
            if (this.props.projectId !== projectId) return;
            this.setState({
                parentProjectMetadata,
                projectStats: project.stats
            });
        } catch (error) {
            console.error(error);
        }
    }
    async fetchProjectRelatedContent () {
        const projectId = this.props.projectId;
        if (!this.props.isPlayerOnly) {
            this.setState({
                projectForks: [],
                projectStudios: [],
                featuredStudios: [],
                featuredProjects: [],
                latestProjects: []
            });
            return;
        }
        const hasProject = projectId && projectId !== '0' && !projectId.startsWith('s');
        this.setState({
            projectForks: [],
            projectStudios: [],
            featuredStudios: [],
            featuredProjects: [],
            latestProjects: []
        });

        try {
            const [
                featuredStudiosResponse,
                featuredProjectsResponse,
                latestProjectsResponse
            ] = await Promise.all([
                requestDashApi('/featured/studios?limit=20&offset=0'),
                requestDashApi('/featured/projects?limit=20&offset=0'),
                requestDashApi('/projects/latest')
            ]);
            const [
                featuredStudiosData,
                featuredProjectsData,
                latestProjectsData
            ] = await Promise.all([
                featuredStudiosResponse.json(),
                featuredProjectsResponse.json(),
                latestProjectsResponse.json()
            ]);
            if (this.props.projectId !== projectId || !this.props.isPlayerOnly) return;
            this.setState({
                featuredStudios: featuredStudiosData?.ok && Array.isArray(featuredStudiosData.studios) ?
                    featuredStudiosData.studios : [],
                featuredProjects: featuredProjectsData?.ok && Array.isArray(featuredProjectsData.projects) ?
                    featuredProjectsData.projects : [],
                latestProjects: latestProjectsData?.ok && Array.isArray(latestProjectsData.projects) ?
                    latestProjectsData.projects : []
            });
        } catch (error) {
            if (this.props.projectId === projectId && this.props.isPlayerOnly) {
                this.setState({
                    featuredStudios: [],
                    featuredProjects: [],
                    latestProjects: []
                });
            }
        }

        if (!hasProject || this.props.projectId !== projectId || !this.props.isPlayerOnly) return;

        try {
            const [forksResponse, studiosResponse] = await Promise.all([
                requestDashApi(`/projects/${projectId}/forks?limit=20&offset=0`),
                requestDashApi(`/projects/${projectId}/studios?limit=20&offset=0`)
            ]);
            const [forksData, studiosData] = await Promise.all([
                forksResponse.json(),
                studiosResponse.json()
            ]);
            if (this.props.projectId !== projectId || !this.props.isPlayerOnly) return;
            this.setState({
                projectForks: forksData?.ok && Array.isArray(forksData.forks) ?
                    forksData.forks : [],
                projectStudios: studiosData?.ok && Array.isArray(studiosData.studios) ?
                    studiosData.studios : []
            });
        } catch (error) {
            if (this.props.projectId === projectId) {
                this.setState({
                    projectForks: [],
                    projectStudios: []
                });
            }
        }
    }
    async handleChangeProjectDescription (text) {
        if (typeof text !== 'string') return;
 
        const {projectId} = this.props;
        if (!projectId || projectId === '0' || projectId.startsWith('s')) return;
 
        const prevText = this.state.descriptionOverride ?
            this.state.descriptionOverride :
            (this.props.description.instructions || '');
 
        this.setState({
            descriptionOverride: text,
            descriptionSaving: true
        });
 
        try {
            const res = await requestDashApi(`/projects/${projectId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({description: text}),
                credentials: 'include'
            });
            const data = await res.json();
            if (!res.ok || !data.ok) {
                throw new Error(data.error || 'Failed to update project description');
            }
        } catch (error) {
            this.setState({descriptionOverride: prevText});
            alert(error.message || error); // eslint-disable-line no-alert
        } finally {
            this.setState({descriptionSaving: false});
        }
    }
    onActivateTab (tab) {
        this.setState({
            activeTabIndex: tab
        });
    }
    render () {
        if (isInvalidEmbed) {
            return <InvalidEmbed />;
        }

        const {
            /* eslint-disable no-unused-vars */
            intl,
            session,
            authorId,
            hasCloudVariables,
            description,
            isFullScreen,
            isLoading,
            isPlayerOnly,
            isRtl,
            projectId,
            /* eslint-enable no-unused-vars */
            ...props
        } = this.props;
        const isHomepage = isPlayerOnly && !isFullScreen;
        const isEditor = !isPlayerOnly;
        const hasProject = projectId && projectId !== '0' && !projectId.startsWith('s');
        const homepageStageWidth = Math.max(480, props.customStageSize.width) + 2;
        const descriptionText = this.state.descriptionOverride ?
            this.state.descriptionOverride :
            (description.instructions || '');
        return (
            <div
                className={classNames(styles.container, {
                    [styles.playerOnly]: isHomepage,
                    [styles.editor]: isEditor
                })}
                dir={isRtl ? 'rtl' : 'ltr'}
            >
                <RenderLoader />
                {isHomepage ? (
                    <WrappedMenuBar
                        canChangeLanguage
                        canManageFiles
                        canChangeTheme
                        enableSeeInside
                        onClickAddonSettings={handleClickAddonSettings}
                    />
                ) : null}
                <div className={styles.center}>
                    <div
                        className={styles.wrapperRegulator}
                        style={isHomepage ? ({
                            width: `${homepageStageWidth}px`
                        }) : null}
                    >
                        <GUI
                            onClickAddonSettings={handleClickAddonSettings}
                            onUpdateProjectTitle={this.handleUpdateProjectTitle}
                            backpackVisible
                            backpackHost="_local_"
                            {...props}
                        />
                        {isHomepage && (
                            <StageFooter projectId={projectId} />
                        )}
                    </div>
                    {isHomepage && (
                        <div
                            className={styles.projectRelatedContainer}
                            style={{
                                width: `calc(${homepageStageWidth}px + 480px + 1rem + 0.125rem + 0.5rem)`
                            }}
                        >
                            <div
                                className={classNames(styles.section, styles.projectRelatedSection)}
                                hidden={!hasProject || this.state.projectForks.length === 0}
                            >
                                <div className={styles.projectRelatedHeader}>
                                    <h2>
                                        <FormattedMessage
                                            defaultMessage="Forks ({count})"
                                            // eslint-disable-next-line max-len
                                            description="Title for the current project's fork list and count on the homepage"
                                            id="dash.home.project.forks"
                                            values={{count: this.state.projectStats?.forks || 0}}
                                        />
                                    </h2>
                                    <a
                                        href={`./search?q=forksof%3A${projectId}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.projectRelatedViewAll}
                                    >
                                        <FormattedMessage
                                            defaultMessage="View all"
                                            description="Link text for viewing all items on user's profile"
                                            id="dash.user.viewAll"
                                        />
                                    </a>
                                </div>
                                <div className={styles.projectRelatedGrid}>
                                    {/* eslint-disable-next-line max-len */}
                                    {this.state.projectForks.length > 0 ? this.state.projectForks.map(project => (
                                        <div
                                            key={project.id}
                                            className={styles.projectRelatedCard}
                                            title={intl.formatMessage(
                                                messages.hoverText,
                                                {author: project.author.username, title: project.name}
                                            )}
                                            // eslint-disable-next-line react/jsx-no-bind
                                            onClick={() => window.open(`./#${project.id}`, '_blank')}
                                        >
                                            <div className={styles.projectRelatedThumbWrapper}>
                                                <img
                                                    draggable={false}
                                                    src={`https://api.dashblocks.org/projects/thumbnails/${project.thumbnailId || 1}`}
                                                    alt={project.id}
                                                />
                                            </div>
                                            <div className={styles.projectRelatedInfo}>
                                                <h4>{project.name}</h4>
                                                <p>
                                                    <FormattedMessage
                                                        defaultMessage="by {author}"
                                                        // eslint-disable-next-line max-len
                                                        description="Displayed under project title to credit creator"
                                                        id="tw.studioview.authorAttribution"
                                                        values={{
                                                            author: project.author.username
                                                        }}
                                                    />
                                                </p>
                                            </div>
                                        </div>
                                    )) : (
                                        <FormattedMessage
                                            defaultMessage="This project has no forks"
                                            description="Placeholder when a project has no forks on the homepage"
                                            id="dash.home.project.forks.placeholder"
                                        />
                                    )}
                                </div>
                            </div>
                            <div
                                className={classNames(styles.section, styles.projectRelatedSection)}
                                hidden={!hasProject || this.state.projectStudios.length === 0}
                            >
                                <div className={styles.projectRelatedHeader}>
                                    <h2>
                                        <FormattedMessage
                                            defaultMessage="Studios ({count})"
                                            // eslint-disable-next-line max-len
                                            description="Title for the current project's studio list and count on the homepage"
                                            id="dash.home.project.studios"
                                            values={{count: this.state.projectStats?.studios || 0}}
                                        />
                                    </h2>
                                    <a
                                        href={`./search?q=studiosof%3A${projectId}&type=studios`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.projectRelatedViewAll}
                                    >
                                        <FormattedMessage
                                            defaultMessage="View all"
                                            description="Link text for viewing all items on user's profile"
                                            id="dash.user.viewAll"
                                        />
                                    </a>
                                </div>
                                <div className={styles.projectRelatedGrid}>
                                    {/* eslint-disable-next-line max-len */}
                                    {this.state.projectStudios.length > 0 ? this.state.projectStudios.map(studio => (
                                        <div
                                            key={studio.id}
                                            className={styles.projectRelatedStudioCard}
                                            title={intl.formatMessage(
                                                messages.hoverText,
                                                {author: studio.owner.username, title: studio.name}
                                            )}
                                            // eslint-disable-next-line react/jsx-no-bind
                                            onClick={() => window.open(`./studio#${studio.id}`, '_blank')}
                                        >
                                            <div className={styles.projectRelatedStudioThumbWrapper}>
                                                <img
                                                    draggable={false}
                                                    // eslint-disable-next-line max-len
                                                    src={`https://api.dashblocks.org/studios/thumbnails/${studio.thumbnailId || 1}`}
                                                    alt={studio.id}
                                                />
                                            </div>
                                            <div className={styles.projectRelatedInfo}>
                                                <h4>{studio.name}</h4>
                                                <p>
                                                    <FormattedMessage
                                                        defaultMessage="by {author}"
                                                        // eslint-disable-next-line max-len
                                                        description="Displayed under project title to credit creator"
                                                        id="tw.studioview.authorAttribution"
                                                        values={{
                                                            author: studio.owner.username
                                                        }}
                                                    />
                                                </p>
                                            </div>
                                        </div>
                                    )) : (
                                        <FormattedMessage
                                            defaultMessage="This project is not in any studios"
                                            // eslint-disable-next-line max-len
                                            description="Placeholder when a project is not in any studios on the homepage"
                                            id="dash.home.project.studios.placeholder"
                                        />
                                    )}
                                </div>
                            </div>
                            {hasProject && (
                                <Comments
                                    key={projectId}
                                    className={classNames(styles.section, styles.projectRelatedSection)}
                                    headerClassName={styles.projectRelatedHeader}
                                    scope="projects"
                                    targetId={String(projectId)}
                                    session={session}
                                />
                            )}
                            <div className={classNames(styles.section, styles.projectRelatedSection)}>
                                <div className={styles.projectRelatedHeader}>
                                    <h2>
                                        <FormattedMessage
                                            defaultMessage="Featured Projects"
                                            description="Title of featured projects on the homepage"
                                            id="dash.home.featuredProjects"
                                        />
                                    </h2>
                                    <a
                                        href="./search?q=featured%3A"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.projectRelatedViewAll}
                                    >
                                        <FormattedMessage
                                            defaultMessage="View all"
                                            description="Link text for viewing all items on user's profile"
                                            id="dash.user.viewAll"
                                        />
                                    </a>
                                </div>
                                <div className={styles.projectRelatedGrid}>
                                    {/* eslint-disable-next-line max-len */}
                                    {this.state.featuredProjects.length > 0 ? this.state.featuredProjects.map(project => (
                                        <div
                                            key={project.id}
                                            className={styles.projectRelatedCard}
                                            title={intl.formatMessage(
                                                messages.hoverText,
                                                {author: project.author.username, title: project.name}
                                            )}
                                            // eslint-disable-next-line react/jsx-no-bind
                                            onClick={() => window.open(`./#${project.id}`, '_blank')}
                                        >
                                            <div className={styles.projectRelatedThumbWrapper}>
                                                <img
                                                    draggable={false}
                                                    src={`https://api.dashblocks.org/projects/thumbnails/${project.thumbnailId || 1}`}
                                                    alt={project.id}
                                                />
                                            </div>
                                            <div className={styles.projectRelatedInfo}>
                                                <h4>{project.name}</h4>
                                                <p>
                                                    <FormattedMessage
                                                        defaultMessage="by {author}"
                                                        description="Displayed under project title to credit creator"
                                                        id="tw.studioview.authorAttribution"
                                                        values={{author: project.author.username}}
                                                    />
                                                </p>
                                            </div>
                                        </div>
                                    )) : (
                                        <FormattedMessage
                                            defaultMessage="There are no featured projects"
                                            description="Placeholder when there are no featured projects"
                                            id="dash.featuredProjects.placeholder"
                                        />
                                    )}
                                </div>
                            </div>
                            <div className={classNames(styles.section, styles.projectRelatedSection)}>
                                <div className={styles.projectRelatedHeader}>
                                    <h2>
                                        <FormattedMessage
                                            defaultMessage="Featured Studios"
                                            description="Title of featured studios on the homepage"
                                            id="dash.home.featuredStudios"
                                        />
                                    </h2>
                                    <a
                                        href="./search?q=featured%3A&type=studios"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.projectRelatedViewAll}
                                    >
                                        <FormattedMessage
                                            defaultMessage="View all"
                                            description="Link text for viewing all items on user's profile"
                                            id="dash.user.viewAll"
                                        />
                                    </a>
                                </div>
                                <div className={styles.projectRelatedGrid}>
                                    {this.state.featuredStudios.length > 0 ? this.state.featuredStudios.map(studio => (
                                        <div
                                            key={studio.id}
                                            className={styles.projectRelatedStudioCard}
                                            title={intl.formatMessage(
                                                messages.hoverText,
                                                {author: studio.owner.username, title: studio.name}
                                            )}
                                            // eslint-disable-next-line react/jsx-no-bind
                                            onClick={() => window.open(`./studio#${studio.id}`, '_blank')}
                                        >
                                            <div className={styles.projectRelatedStudioThumbWrapper}>
                                                <img
                                                    draggable={false}
                                                    src={`https://api.dashblocks.org/studios/thumbnails/${studio.thumbnailId || 1}`}
                                                    alt={studio.id}
                                                />
                                            </div>
                                            <div className={styles.projectRelatedInfo}>
                                                <h4>{studio.name}</h4>
                                                <p>
                                                    <FormattedMessage
                                                        defaultMessage="by {author}"
                                                        description="Displayed under project title to credit creator"
                                                        id="tw.studioview.authorAttribution"
                                                        values={{author: studio.owner.username}}
                                                    />
                                                </p>
                                            </div>
                                        </div>
                                    )) : (
                                        <FormattedMessage
                                            defaultMessage="There are no featured studios"
                                            description="Placeholder when there are no featured studios"
                                            id="dash.featuredStudios.placeholder"
                                        />
                                    )}
                                </div>
                            </div>
                            <div className={classNames(styles.section, styles.projectRelatedSection)}>
                                <div className={styles.projectRelatedHeader}>
                                    <h2>
                                        <FormattedMessage
                                            defaultMessage="Latest Projects"
                                            description="Title of latest projects on the homepage"
                                            id="dash.home.latestProjects"
                                        />
                                    </h2>
                                </div>
                                <div className={styles.projectRelatedGrid}>
                                    {this.state.latestProjects.length > 0 ? this.state.latestProjects.map(project => (
                                        <div
                                            key={project.id}
                                            className={styles.projectRelatedCard}
                                            title={intl.formatMessage(
                                                messages.hoverText,
                                                {author: project.author.username, title: project.name}
                                            )}
                                            // eslint-disable-next-line react/jsx-no-bind
                                            onClick={() => window.open(`./#${project.id}`, '_blank')}
                                        >
                                            <div className={styles.projectRelatedThumbWrapper}>
                                                <img
                                                    draggable={false}
                                                    src={`https://api.dashblocks.org/projects/thumbnails/${project.thumbnailId || 1}`}
                                                    alt={project.id}
                                                />
                                            </div>
                                            <div className={styles.projectRelatedInfo}>
                                                <h4>{project.name}</h4>
                                                <p>
                                                    <FormattedMessage
                                                        defaultMessage="by {author}"
                                                        description="Displayed under project title to credit creator"
                                                        id="tw.studioview.authorAttribution"
                                                        values={{author: project.author.username}}
                                                    />
                                                </p>
                                            </div>
                                        </div>
                                    )) : (
                                        <FormattedMessage
                                            defaultMessage="There are no latest projects"
                                            description="Placeholder when there are no latest projects"
                                            id="dash.latestProjects.placeholder"
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                    {isHomepage ? (
                        <React.Fragment>
                            {isNewYearMode() && <NewYearMode />}
                            {isBrowserSupported() ? null : (
                                <BrowserModal isRtl={isRtl} />
                            )}
                            <div className={styles.mainSection}>
                                {this.state.parentProjectMetadata ? (
                                    <div className={classNames(styles.section, styles.projectCredit)}>
                                        <FramedAvatar
                                            // eslint-disable-next-line max-len
                                            avatarSrc={`https://api.dashblocks.org/users/avatars/${this.state.parentProjectMetadata.author.profile.avatarId}`}
                                            avatarClassName={styles.actionAvatar}
                                            className={styles.actionAvatarContainer}
                                            frameId={this.state.parentProjectMetadata.author.profile.avatarFrame}
                                        />
                                        <FormattedMessage
                                            defaultMessage="Thanks to {user} for the original project {project}."
                                            description="Label for crediting original project creator"
                                            id="dash.home.project.credits"
                                            values={{
                                                user: (
                                                    <a href={`user#${this.state.parentProjectMetadata.author.id}`}>
                                                        {this.state.parentProjectMetadata.author.username}
                                                    </a>
                                                ),
                                                project: (
                                                    <a href={`/#${this.state.parentProjectMetadata.id}`}>
                                                        {this.state.parentProjectMetadata.name}
                                                    </a>
                                                )
                                            }}
                                        />
                                    </div>
                                ) : null}
                                <div className={styles.section}>
                                    <ProjectInput />
                                </div>
                                <Tabs
                                    forceRenderTabPanel
                                    className={tabClassNames.tabs}
                                    selectedIndex={this.state.activeTabIndex}
                                    selectedTabClassName={tabClassNames.tabSelected}
                                    selectedTabPanelClassName={tabClassNames.tabPanelSelected}
                                    // eslint-disable-next-line react/jsx-no-bind
                                    onSelect={this.onActivateTab.bind(this)}
                                >
                                    <TabList className={tabClassNames.tabList}>
                                        <Tab className={tabClassNames.tab}>
                                            <TWRenderRecoloredImage
                                                draggable={false}
                                                src={aboutIcon}
                                            />
                                            <FormattedMessage
                                                defaultMessage="About {APP_NAME}"
                                                description="Button to get to the About Dash panel"
                                                id="dash.home.tab.about"
                                                values={{
                                                    APP_NAME
                                                }}
                                            />
                                        </Tab>
                                        <Tab
                                            className={classNames(tabClassNames.tab, {
                                                [tabClassNames.tabDisabled]: !session?.id
                                            })}
                                        >
                                            <TWRenderRecoloredImage
                                                draggable={false}
                                                src={whatsNewIcon /* TODO: Make other icon? */}
                                            />
                                            <FormattedMessage
                                                defaultMessage="What's happening?"
                                                description="Button to get to the What's happening? panel"
                                                id="dash.home.tab.whatsHappening"
                                            />
                                        </Tab>
                                        <Tab className={tabClassNames.tab}>
                                            <TWRenderRecoloredImage
                                                draggable={false}
                                                src={whatsNewIcon}
                                            />
                                            <FormattedMessage
                                                defaultMessage="What's new?"
                                                description="Button to get to the What's New? panel"
                                                id="dash.home.tab.whatsNew"
                                            />
                                        </Tab>
                                        <Tab
                                            className={classNames(tabClassNames.tab, {
                                                [tabClassNames.tabDisabled]: !(
                                                    description.isDashProject ?
                                                        false : (
                                                            description.instructions === 'unshared' ||
                                                        description.credits === 'unshared'
                                                        )
                                                )
                                            })}
                                        >
                                            <TWRenderRecoloredImage
                                                draggable={false}
                                                src={unsharedIcon}
                                            />
                                            <FormattedMessage
                                                defaultMessage="Unshared project"
                                                description="Button to get to the unshared project error panel"
                                                id="dash.home.tab.unshared"
                                            />
                                        </Tab>
                                        <Tab
                                            className={classNames(tabClassNames.tab, {
                                                [tabClassNames.tabDisabled]: !(
                                                    hasCloudVariables &&
                                                    projectId &&
                                                    projectId !== '0' &&
                                                    !projectId.startsWith('s')
                                                )
                                            })}
                                        >
                                            <TWRenderRecoloredImage
                                                draggable={false}
                                                src={cloudIcon}
                                            />
                                            <FormattedMessage
                                                defaultMessage="Cloud variables"
                                                description="Button to get to the cloud variables panel"
                                                id="dash.home.tab.cloud"
                                            />
                                        </Tab>
                                        <Tab
                                            className={classNames(tabClassNames.tab, {
                                                [tabClassNames.tabDisabled]: !(
                                                    (
                                                        description.instructions ||
                                                        description.credits ||
                                                        session?.id === authorId || (
                                                            (session?.role === 'dashteam' || session?.role === 'dt-moderator') &&
                                                            projectId !== '0'
                                                        )
                                                    ) && (
                                                        description.isDashProject ?
                                                            true : !(
                                                                description.instructions === 'unshared' ||
                                                                description.credits === 'unshared'
                                                            )
                                                    )
                                                )
                                            })}
                                        >
                                            <TWRenderRecoloredImage
                                                draggable={false}
                                                src={descriptionIcon}
                                            />
                                            <FormattedMessage
                                                defaultMessage="Description"
                                                description="Button to get to the description panel"
                                                id="dash.home.tab.description"
                                            />
                                        </Tab>
                                    </TabList>
                                    <TabPanel className={tabClassNames.tabPanel}>
                                        <div
                                            className={styles.section}
                                            style={{
                                                overflowY: 'auto',
                                                maxHeight: '520px'
                                            }}
                                        >
                                            <p>
                                                <FormattedMessage
                                                    // eslint-disable-next-line max-len
                                                    defaultMessage="{APP_NAME} is a mod of TurboWarp that adds cool stuff and features for editor. Try it out by clicking on 'See inside' button or by inputting a project ID or URL above or choosing a featured project below."
                                                    description="Description of Dash on the homepage"
                                                    id="dash.home.description"
                                                    values={{
                                                        APP_NAME
                                                    }}
                                                />
                                            </p>
                                            <FeaturedProjects />
                                        </div>
                                    </TabPanel>
                                    <TabPanel className={tabClassNames.tabPanel}>
                                        {session && session.id && (
                                            <div
                                                className={styles.section}
                                                style={{
                                                    overflowY: 'auto',
                                                    maxHeight: '520px'
                                                }}
                                            >
                                                <WhatsHappening intl={intl} />
                                            </div>
                                        )}
                                    </TabPanel>
                                    <TabPanel className={tabClassNames.tabPanel}>
                                        <div
                                            className={styles.section}
                                            style={{
                                                overflowY: 'auto',
                                                maxHeight: '520px'
                                            }}
                                        >
                                            <WhatsNew />
                                        </div>
                                    </TabPanel>
                                    <TabPanel className={tabClassNames.tabPanel}>
                                        {(
                                            !description.isDashProject && (
                                                description.instructions === 'unshared' ||
                                                description.credits === 'unshared'
                                            )
                                        ) && (
                                            <div
                                                className={styles.section}
                                                style={{
                                                    overflowY: 'auto',
                                                    maxHeight: '520px'
                                                }}
                                            >
                                                <div className={classNames(styles.infobox, styles.unsharedUpdate)}>
                                                    <p>
                                                        <FormattedMessage
                                                            defaultMessage="Unshared projects are no longer visible."
                                                            description="Appears on unshared projects"
                                                            id="tw.unshared2.1"
                                                        />
                                                    </p>
                                                    <p>
                                                        <FormattedMessage
                                                            defaultMessage="For more information, visit: {link}"
                                                            description="Appears on unshared projects"
                                                            id="tw.unshared.2"
                                                            values={{
                                                                link: (
                                                                    <a
                                                                        href="https://dashblocks.org/docs/unshared-projects"
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                    >
                                                                        {'https://dashblocks.org/docs/unshared-projects'}
                                                                    </a>
                                                                )
                                                            }}
                                                        />
                                                    </p>
                                                    <p>
                                                        <FormattedMessage
                                                            // eslint-disable-next-line max-len
                                                            defaultMessage="If the project was shared recently, this message may appear incorrectly for a few minutes."
                                                            description="Appears on unshared projects"
                                                            id="tw.unshared.cache"
                                                        />
                                                    </p>
                                                    <p>
                                                        <FormattedMessage
                                                            // eslint-disable-next-line max-len
                                                            defaultMessage="If this project is actually shared, please report a bug."
                                                            description="Appears on unshared projects"
                                                            id="tw.unshared.bug"
                                                        />
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </TabPanel>
                                    <TabPanel className={tabClassNames.tabPanel}>
                                        {hasCloudVariables && projectId !== '0' && (
                                            <div
                                                className={styles.section}
                                                style={{
                                                    overflowY: 'auto',
                                                    maxHeight: '520px'
                                                }}
                                            >
                                                <CloudVariableBadge />
                                            </div>
                                        )}
                                    </TabPanel>
                                    <TabPanel className={tabClassNames.tabPanel}>
                                        {(
                                            description.instructions ||
                                            description.credits ||
                                            session?.id === authorId || (
                                                (session?.role === 'dashteam' || session?.role === 'dt-moderator') &&
                                                projectId !== '0' &&
                                                (
                                                    description.isDashProject ?
                                                        true : !(
                                                            description.instructions === 'unshared' ||
                                                            description.credits === 'unshared'
                                                        )
                                                )
                                            )) ? (
                                                <div
                                                    className={styles.section}
                                                    style={{
                                                        overflowY: 'auto',
                                                        maxHeight: '520px'
                                                    }}
                                                >
                                                    {session?.id === authorId || session?.role === 'dashteam' || session?.role === 'dt-moderator' ? (
                                                        <BufferedInput
                                                            className={styles.descriptionField}
                                                            maxLength="1000"
                                                            multiline
                                                            placeholder={intl.formatMessage(
                                                                messages.descriptionInputPlaceholder
                                                            )}
                                                            tabIndex="0"
                                                            value={descriptionText}
                                                            onSubmit={this.handleChangeProjectDescription}
                                                            disabled={this.state.descriptionSaving}
                                                        />
                                                    ) : (
                                                        <Description
                                                            instructions={description.instructions}
                                                            credits={description.credits}
                                                            isDashProject={description.isDashProject}
                                                            projectId={projectId}
                                                        />
                                                    )}
                                                </div>
                                            ) : null}
                                    </TabPanel>
                                </Tabs>
                            </div>
                        </React.Fragment>
                    ) : (isNewYearMode() && <NewYearMode />)}
                </div>
                {isHomepage && <Footer />}
            </div>
        );
    }
}

Interface.propTypes = {
    intl: intlShape,
    session: PropTypes.object,
    authorId: PropTypes.string,
    hasCloudVariables: PropTypes.bool,
    customStageSize: PropTypes.shape({
        width: PropTypes.number,
        height: PropTypes.number
    }),
    description: PropTypes.shape({
        credits: PropTypes.string,
        instructions: PropTypes.string,
        isDashProject: PropTypes.bool
    }),
    isFullScreen: PropTypes.bool,
    isLoading: PropTypes.bool,
    isPlayerOnly: PropTypes.bool,
    isRtl: PropTypes.bool,
    projectId: PropTypes.string
};

const mapStateToProps = state => ({
    session: state.scratchGui.dash.session,
    authorId: state.scratchGui.tw.author ? state.scratchGui.tw.author.userId : null,
    hasCloudVariables: state.scratchGui.tw.hasCloudVariables,
    customStageSize: state.scratchGui.customStageSize,
    description: state.scratchGui.tw.description,
    isFullScreen: state.scratchGui.mode.isFullScreen,
    isLoading: getIsLoading(state.scratchGui.projectState.loadingState),
    isPlayerOnly: state.scratchGui.mode.isPlayerOnly,
    isRtl: state.locales.isRtl,
    projectId: state.scratchGui.projectState.projectId
});

const mapDispatchToProps = () => ({});

const ConnectedInterface = injectIntl(connect(
    mapStateToProps,
    mapDispatchToProps
)(Interface));

const WrappedInterface = compose(
    AppStateHOC,
    ErrorBoundaryHOC('TW Interface'),
    TWProjectMetaFetcherHOC,
    TWStateManagerHOC,
    TWPackagerIntegrationHOC
)(ConnectedInterface);

export default WrappedInterface;
export {Footer};
