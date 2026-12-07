import classNames from 'classnames';
import PropTypes from 'prop-types';
import React, {useState, useRef, useEffect} from 'react';
import useHashId from './use-hash-id.jsx';
import {connect} from 'react-redux';
import {FormattedMessage, FormattedDate, FormattedRelative, defineMessages, injectIntl, intlShape} from 'react-intl';
import AppStateHOC from '../../lib/app-state-hoc.jsx';
import render from '../app-target';
import * as styles from './user.css';

import {APP_NAME} from '../../lib/brand';
import Comments from '../../components/dash-comments/comments.jsx';
import {Footer} from '../render-interface.jsx';
import decorate from '../../lib/decorate-text.jsx';
import LazyMenuBar from '../../components/menu-bar/lazy-menu-bar.jsx';
import {applyGuiColors} from '../../lib/themes/guiHelpers';
import {detectTheme} from '../../lib/themes/themePersistance';

import getSession, {requestDashApi} from '../../lib/dash-api';

import Button from '../../components/button/button.jsx';
import Spinner from '../../components/spinner/spinner.jsx';
import BufferedInputHOC from '../../components/forms/buffered-input-hoc.jsx';
import Input from '../../components/forms/input.jsx';
const BufferedInput = BufferedInputHOC(Input);

import Appearance from '../../components/dash-appearance/appearance.jsx';
import {profileBackground} from '../../lib/gradient-maker';
import {setSession as setDashSession} from '../../reducers/dash';
import FramedAvatar from '../../components/dash-framed-avatar/framed-avatar.jsx';

import linkIcon from './icon--link.svg';
import editIcon from './icon--edit.svg';
import deleteIcon from './icon--delete.svg';

/* eslint-disable react/jsx-no-literals, no-alert, no-catch-shadow, no-shadow, require-jsdoc, func-style */

const theme = detectTheme();
applyGuiColors(theme);

// Browser support is not perfect yet
const relativeTimeSupported = () => typeof Intl !== 'undefined' && typeof Intl.RelativeTimeFormat !== 'undefined';

const messages = defineMessages({
    // New Dasher is "Dasher" and Dasher is "Dasher+" is backend
    dasherRole: {
        defaultMessage: 'New Dasher',
        description: '"Dasher" role name',
        id: 'dash.user.role.dasher'
    },
    dasherPlusRole: {
        defaultMessage: 'Dasher',
        description: '"Dasher+" role name',
        id: 'dash.user.role.dasherPlus'
    },
    dashSupporterRole: {
        defaultMessage: 'Dash Supporter',
        description: '"Dash Supporter" role name',
        id: 'dash.user.role.dashSupporter'
    },
    dashTeamModeratorRole: {
        defaultMessage: 'DT: Moderator',
        description: '"Dash Team: Moderator" role name',
        id: 'dash.user.role.dashTeamModerator'
    },
    dashTeamDeveloperRole: {
        defaultMessage: 'DT: Developer',
        description: '"Dash Team: Developer" role name',
        id: 'dash.user.role.dashTeamDeveloper'
    },
    hoverText: {
        defaultMessage: '{title} by {author}',
        description: 'Displayed when hovering on a project',
        id: 'tw.studioview.hoverText'
    },
    descriptionPlaceholder: {
        id: 'dash.user.description.placeholder',
        description: 'Placeholder for user\'s description when blank',
        defaultMessage: 'This user is kinda quiet...'
    },
    descriptionInputPlaceholder: {
        id: 'dash.user.description.inputPlaceholder',
        description: 'Placeholder for user\'s description input when blank',
        defaultMessage: 'Who are you? What are you working on? ...'
    },
    descriptionInputPlaceholderForDasher: {
        id: 'dash.user.description.inputPlaceholderForDasher',
        description: 'Placeholder for notifying that descriptions are only available for Dasher+ role and higher',
        defaultMessage: 'Descriptions are available only for Dasher+ role and higher. Come back later!'
    }
});

const User = props => {
    const id = useHashId();
    const [userData, setUserData] = useState(null);
    const [avatarCacheBuster, setAvatarCacheBuster] = useState(Date.now());
    const [isFollowing, setIsFollowing] = useState(false);
    const [followButtonDisabled, setFollowButtonDisabled] = useState(false);
    const [descriptionDisabled, setDescriptionDisabled] = useState(false);
    const [recommendProjectButtonDisabled, setRecommendProjectButtonDisabled] = useState(false);
    const [projects, setProjects] = useState([]);
    const [studios, setStudios] = useState([]);
    const [links, setLinks] = useState([]);
    const [linksActionDisabled, setLinksActionDisabled] = useState(false);
    const [achievements, setAchievements] = useState([]);
    const [followers, setFollowers] = useState([]);
    const [following, setFollowing] = useState([]);

    const [actions, setActions] = useState([]);
    const [hasMoreActions, setHasMoreActions] = useState(false);
    const [actionsOffset, setActionsOffset] = useState(0);
    const [actionsLoading, setActionsLoading] = useState(false);

    const [avatarBackground, setAvatarBackground] = useState(null);
    const [appearanceOpen, setAppearanceOpen] = useState(false);
    const [isMyProfile, setIsMyProfile] = useState(false);
    const [session, setSession] = useState(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fileInputRef = useRef(null);

    useEffect(() => {
        setAppearanceOpen(false);
        const fetchFullProfile = async () => {
            setLoading(true);
            setError(null);
            let user;
            try {
                const currentSession = await getSession();
                const isCurrentUser = currentSession?.id?.toString() === id ||
                    currentSession?.username?.toLowerCase() === id?.toLowerCase();
                setIsMyProfile(isCurrentUser);
                setSession(currentSession);
                const userRes = await requestDashApi(`/users/profiles/${id}`, {credentials: 'include'});
                user = await userRes.json();

                if (!user.ok) throw new Error(user.error);
                document.title = `${user.user.username} - ${APP_NAME}`;
                // Only Dasher+ or higher can do this
                if (user.user.role === 'dasher') setDescriptionDisabled(true);
                setUserData(user.user);
                setIsFollowing(user.user.isFollowing);
                setAchievements(user.user.profile.achievements);
                setLinks(user.user.profile.links);

                const projectsRes = await requestDashApi(`/users/profiles/${id}/projects?limit=20&offset=0`);
                const projectsData = await projectsRes.json();
                setProjects(projectsData.projects);

                const studiosRes = await requestDashApi(`/users/profiles/${id}/studios?limit=20&offset=0`);
                const studiosData = await studiosRes.json();
                setStudios(studiosData.studios);

                const followersRes = await requestDashApi(`/users/profiles/${id}/followers?limit=20&offset=0`);
                const followersData = await followersRes.json();
                setFollowers(followersData.followers);

                const followingRes = await requestDashApi(`/users/profiles/${id}/following?limit=20&offset=0`);
                const followingData = await followingRes.json();
                setFollowing(followingData.following);

                const actionsRes = await requestDashApi(`/users/profiles/${id}/actions?limit=20&offset=0`);
                const actionsData = await actionsRes.json();
                setActions(actionsData.actions);
                setHasMoreActions(actionsData.actions.length === 20);
                setActionsOffset(actionsData.actions.length);
            } catch (caughtError) {
                setError(caughtError.message);
            } finally {
                setLoading(false);
            }
        };

        fetchFullProfile();
    }, [id]);

    useEffect(() => {
        const avgGradientByImgSections = async (src, sections, points) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.src = src;
            await img.decode();

            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const imgData = ctx.getImageData(0, 0, img.width, img.height).data;
            
            const avgCssColors = [];
            for (let section = 0; section < sections; section++) {
                const colors = [];
                for (let x = 0; x < points; x++) {
                    for (let y = 0; y < points * sections; y++) {
                        const realX = Math.round((((section * points) + x) * img.width) / ((sections * points) - 1));
                        const realY = Math.round((y * img.height) / ((sections * points) - 1));
                        const i = ((realY * img.width) + realX) * 4;
                        // Check that the color isn't completely transparent
                        if (imgData[i + 3] > 0) {
                            colors.push([
                                imgData[i],
                                imgData[i + 1],
                                imgData[i + 2],
                                imgData[i + 3]
                            ]);
                        }
                    }
                }
                if (colors.length > 0) {
                    const [r, g, b, a] = colors
                        .reduce(
                            ([r1, g1, b1, a1], [r2, g2, b2, a2]) => [
                                r1 + r2,
                                g1 + g2,
                                b1 + b2,
                                a1 + a2
                            ],
                            [0, 0, 0, 0]
                        )
                        .map(v => v / colors.length);
                    const backgroundMix = 60 + (((a - 255) / 2.55) * 0.4);
                    avgCssColors.push(`color-mix(in srgb, rgb(${r}, ${g}, ${b}), var(--ui-white) ${backgroundMix}%)`);
                } else {
                    avgCssColors.push('var(--ui-white)');
                }
            }

            return {
                type: 'linear',
                angle: 90,
                stops: avgCssColors.map((color, i) => ({
                    color: color,
                    position: avgCssColors.length === 1 ?
                        '0%' :
                        `${(i / (avgCssColors.length - 1)) * 100}%`
                }))
            };
        };

        let active = true;
        setAvatarBackground(null);
        if (userData?.profile?.avatarId) {
            avgGradientByImgSections(
                `https://api.dashblocks.org/users/avatars/${userData.profile.avatarId}?t=${avatarCacheBuster}`,
                5,
                2
            ).then(result => {
                if (active) {
                    setAvatarBackground(`linear-gradient(${result.angle}deg, ${result.stops.map(stop =>
                        `${stop.color} ${stop.position}`
                    ).join(', ')})`);
                }
            })
                .catch(() => {});
        }
        return () => {
            active = false;
        };
    }, [userData?.profile?.avatarId, avatarCacheBuster]);

    const getAchievement = achievement => {
        switch (achievement.type) {
        case 'reached-projects-count':
        case 'first-project': {
            if (!achievement.count || achievement.count === 1) {
                return (
                    <>
                        {/* TODO: Icon */}
                        <h4>
                            <FormattedMessage
                                defaultMessage="First Project"
                                description="Title for achievement for creating the first project"
                                id="dash.user.achievements.firstProject.title"
                            />
                        </h4>
                        <FormattedMessage
                        // eslint-disable-next-line max-len
                            defaultMessage='Created the first project "{firstProject}" on Dash.'
                            // eslint-disable-next-line max-len
                            description="Description for achievement for creating the first project, with a link to the project"
                            id="dash.user.achievements.firstProject.info"
                            values={{
                                firstProject: (
                                    <a
                                        href={`./#${achievement.project.id}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        {achievement.project.name}
                                    </a>
                                )
                            }}
                        />
                    </>
                );
            }

            return (
                <>
                    {/* TODO: Icon */}
                    <h4>
                        <FormattedMessage
                            defaultMessage="{count} Projects Reached"
                            description="Title for achievement of reached projects"
                            id="dash.user.achievements.reachedProjectsCount.title"
                            values={{
                                count: achievement.count
                            }}
                        />
                    </h4>
                    <FormattedMessage
                        defaultMessage="Reached {count} projects on Dash."
                        description="Description for achievement for reached projects"
                        id="dash.user.achievements.reachedProjectsCount.info"
                        values={{
                            count: achievement.count
                        }}
                    />
                </>
            );
        }
        case 'reached-followers-count':
            return (
                <>
                    {/* TODO: Icon */}
                    <h4>
                        <FormattedMessage
                            defaultMessage="{count} Followers Reached"
                            description="Title for achievement of reached followers"
                            id="dash.user.achievements.reachedFollowersCount.title"
                            values={{
                                count: achievement.count
                            }}
                        />
                    </h4>
                    <FormattedMessage
                        defaultMessage="Reached {count} followers on Dash."
                        description="Description for achievement of reached followers"
                        id="dash.user.achievements.reachedFollowersCount.info"
                        values={{
                            count: achievement.count
                        }}
                    />
                </>
            );
        default:
            return (
                <FormattedMessage
                    defaultMessage="Unknown achievement."
                    description="Displayed when an achievement has an unknown type"
                    id="dash.user.achievements.unknown"
                />
            );
        }
    };

    const handleChangeAvatar = async function (e) {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('avatar', file);

        const response = await requestDashApi('/users/upload-avatar', {
            method: 'POST',
            body: formData,
            credentials: 'include'
        });
        const data = await response.json();
        if (data.ok) {
            setUserData(prev => ({
                ...prev,
                profile: {
                    ...prev.profile,
                    avatarId: data.avatarId
                }
            }));
            setAvatarCacheBuster(Date.now());
        } else {
            alert(data.error);
        }
    };

    const handleAvatarClick = () => {
        if (isMyProfile && fileInputRef.current) {
            fileInputRef.current.click();
        }
    };

    const handleClickFollowButton = async function () {
        setFollowButtonDisabled(true);
        if (!session || !session.id) {
            window.open('./login', '_blank');
            setFollowButtonDisabled(false);
            return;
        }

        const endpoint = isFollowing ? 'unfollow' : 'follow';
        try {
            const response = await requestDashApi(`/users/profiles/${id}/${endpoint}`, {
                method: 'POST',
                credentials: 'include'
            });
            const data = await response.json();
            if (!data.ok) {
                throw new Error(data.error);
            }
            setIsFollowing(prev => !prev);
            const userRes = await requestDashApi(`/users/profiles/${id}`, {credentials: 'include'});
            const user = await userRes.json();
            if (!user.ok) throw new Error(user.error);
            // Only Dasher+ or higher can do this
            if (user.user.role === 'dasher') setDescriptionDisabled(true);
            setUserData(user.user);
            const followersRes = await requestDashApi(`/users/profiles/${id}/followers?limit=20&offset=0`);
            const followersData = await followersRes.json();
            setFollowers(followersData.followers);
        } catch (caughtError) {
            alert(caughtError.message);
        } finally {
            setFollowButtonDisabled(false);
        }
    };

    const handleChangeDescription = async function (description) {
        if (typeof description !== 'string') return;
        const prevDescription = userData.profile.description;

        setDescriptionDisabled(true);
        setUserData(prev => ({
            ...prev,
            profile: {
                ...prev.profile,
                description
            }
        }));
        try {
            let response;
            if ((session?.role === 'dashteam' || session?.role === 'dt-moderator') && !isMyProfile) {
                response = await requestDashApi(`/users/set-description?target=${userData.username}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({description}),
                    credentials: 'include'
                });
            } else {
                response = await requestDashApi('/users/set-description', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({description}),
                    credentials: 'include'
                });
            }
            const data = await response.json();
            if (!data.ok) {
                throw new Error(data.error);
            }
        } catch (caughtError) {
            setUserData(prev => ({
                ...prev,
                profile: {
                    ...prev.profile,
                    description: prevDescription
                }
            }));
            alert(caughtError.message);
        } finally {
            setDescriptionDisabled(false);
        }
    };

    const handleSetRecommendedProject = async function () {
        // TODO: Project selector instead of prompt
        const projectId = Number(prompt('Project ID:'));
        if (!projectId) return;
        const prevRecommendedProject = userData.profile.recommendedProject;

        setRecommendProjectButtonDisabled(true);
        try {
            const response = await requestDashApi('/users/set-recommended-project', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({projectId}),
                credentials: 'include'
            });
            const data = await response.json();
            if (!data.ok) {
                throw new Error(data.error);
            }
            const projectData = (await (await requestDashApi(`/projects/${projectId}`)).json())?.project;
            setUserData(prev => ({
                ...prev,
                profile: {
                    ...prev.profile,
                    recommendedProject: {
                        id: projectId,
                        name: projectData?.name || 'Unknown',
                        thumbnailId: projectData?.thumbnailId || 1
                    }
                }
            }));
        } catch (caughtError) {
            setUserData(prev => ({
                ...prev,
                profile: {
                    ...prev.profile,
                    recommendedProject: prevRecommendedProject
                }
            }));
            alert(caughtError.message);
        } finally {
            setRecommendProjectButtonDisabled(false);
        }
    };

    const handleAddLink = async function () {
        const label = prompt('Label (optional):');
        const link = prompt('Link (must start with http:// or https://):');
        if (!link) return;

        setLinksActionDisabled(true);
        try {
            const response = await requestDashApi('/users/add-link', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({label, link}),
                credentials: 'include'
            });
            const data = await response.json();
            if (!data.ok) return alert(data.error || 'Failed to add link');
            setUserData(data.user);
            setLinks(data.user.profile?.links || data.user.links || []);
        } catch (caughtError) {
            alert(caughtError.message);
        } finally {
            setLinksActionDisabled(false);
        }
    };

    const handleUpdateLink = async function (index) {
        const prev = links[index] || {};
        const label = prompt('Label (optional):', prev.label);
        const link = prompt('Link (must start with http:// or https://):', prev.link);
        if (!link) return;

        setLinksActionDisabled(true);
        try {
            const response = await requestDashApi('/users/update-link', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({linkIndex: index, label, link}),
                credentials: 'include'
            });
            const data = await response.json();
            if (!data.ok) return alert(data.error || 'Failed to update link');
            setUserData(data.user);
            setLinks(data.user.profile?.links || data.user.links || []);
        } catch (caughtError) {
            alert(caughtError.message);
        } finally {
            setLinksActionDisabled(false);
        }
    };

    const handleRemoveLink = async function (index) {
        if (!confirm('Remove this link?')) return;

        setLinksActionDisabled(true);
        try {
            const response = await requestDashApi('/users/remove-link', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({linkIndex: index}),
                credentials: 'include'
            });
            const data = await response.json();
            if (!data.ok) return alert(data.error || 'Failed to remove link');
            setUserData(data.user);
            setLinks(data.user.profile?.links || data.user.links || []);
        } catch (caughtError) {
            alert(caughtError.message);
        } finally {
            setLinksActionDisabled(false);
        }
    };

    const getActionContent = action => {
        switch (action.type) {
        case 'shared-project':
            return (
                <FormattedMessage
                    defaultMessage="{user} shared project {project}"
                    description="Displayed when someone shared project"
                    id="dash.home.whatsHappening.sharedProject"
                    values={{
                        user: <b>{userData.username}</b>,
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
                        user: <b>{userData.username}</b>,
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
                        user: <b>{userData.username}</b>,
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

    const handleLoadMoreActions = async () => {
        setActionsLoading(true);
        try {
            const response = await requestDashApi(`/users/profiles/${id}/actions?limit=20&offset=${actionsOffset}`);
            const data = await response.json();
            if (!data.ok) throw new Error(data.error);
            setActions(prev => [...prev, ...data.actions]);
            setHasMoreActions(data.actions.length === 20);
            setActionsOffset(prev => prev + data.actions.length);
        } catch (caughtError) {
            alert(caughtError.message);
        } finally {
            setActionsLoading(false);
        }
    };

    if (loading) {
        return (
            <>
                <LazyMenuBar />
                <div className={styles.spinner}>
                    <Spinner
                        level={'primary'}
                        showLazyMessages
                        large
                    />
                </div>
                <Footer />
            </>
        );
    }
    if (error) {
        return (
            <>
                <LazyMenuBar />
                <div>Error: {error}</div>
                <Footer />
            </>
        );
    }
    if (!userData) {
        return (
            <>
                <LazyMenuBar />
                <div>Failed to load user data</div>
                <Footer />
            </>
        );
    }

    const canOpenAppearance = isMyProfile && Boolean(session?.id) && String(session.id) === String(userData.id);
    const applyAppearance = updated => {
        if (String(updated.id) !== String(userData.id)) return;
        const changes = {gradient: updated.profile.gradient, avatarFrame: updated.profile.avatarFrame};
        setUserData(previous => ({...previous, profile: {...previous.profile, ...changes}}));
        const nextSession = {...session, profile: {...session.profile, ...changes}};
        setSession(nextSession);
        props.updateSession(nextSession);
    };

    const joinDate = userData.joinedAt ? new Date(userData.joinedAt) : null;
    const lastActiveDate = userData.lastActive ? new Date(userData.lastActive) : null;

    /* eslint-disable max-len, react/jsx-no-bind */
    return (
        <>
            <LazyMenuBar />
            <div
                className={styles.container}
                dir={props.isRtl ? 'rtl' : 'ltr'}
            >
                <div className={styles.userWrapper}>
                    <div className={styles.userAboutWrapper}>
                        <div className={styles.userAbout}>
                            <div
                                className={classNames(styles.section, styles.userHeader)}
                                style={{backgroundImage: profileBackground(userData.profile.gradient) || avatarBackground}}
                            >
                                <input
                                    type="file"
                                    accept=".png,.jpg,.jpeg,.img,.gif"
                                    ref={fileInputRef}
                                    onChange={handleChangeAvatar}
                                    style={{display: 'none'}}
                                />
                                <FramedAvatar
                                    // eslint-disable-next-line max-len
                                    avatarSrc={`https://api.dashblocks.org/users/avatars/${userData.profile.avatarId}?t=${avatarCacheBuster}`}
                                    avatarClassName={styles.avatar}
                                    className={styles.avatarContainer}
                                    frameId={userData.profile.avatarFrame}
                                    onClick={handleAvatarClick}
                                    style={isMyProfile ? {cursor: 'pointer'} : null}
                                />
                                <div className={styles.userInfo}>
                                    <div className={styles.userInfoRow}>
                                        <h2>{userData.username}</h2>
                                        <span className={styles.userId}>
                                            #{userData.id}
                                        </span>
                                        <span
                                            className={classNames(styles.roleBadge, {
                                                [styles.dashSupporterRoleBadge]: userData.role === 'dash-supporter'
                                            })}
                                        >
                                            {userData.role === 'dashteam' ?
                                                props.intl.formatMessage(messages.dashTeamDeveloperRole) :
                                                userData.role === 'dt-moderator' ?
                                                    props.intl.formatMessage(messages.dashTeamModeratorRole) :
                                                    userData.role === 'dasher+' ?
                                                        props.intl.formatMessage(messages.dasherPlusRole) :
                                                        userData.role === 'dash-supporter' ?
                                                            props.intl.formatMessage(messages.dashSupporterRole) :
                                                            props.intl.formatMessage(messages.dasherRole)}
                                        </span>
                                    </div>
                                    {canOpenAppearance && (
                                        <button
                                            className={classNames(styles.followButton, styles.appearanceButton)}
                                            type="button"
                                            onClick={() => setAppearanceOpen(true)}
                                        >
                                            <FormattedMessage
                                                id="dash.appearance.title"
                                                defaultMessage="Appearance"
                                                description="Profile appearance"
                                            />
                                        </button>
                                    )}
                                    {canOpenAppearance && appearanceOpen && (
                                        <Appearance
                                            key={userData.id}
                                            avatarBackground={avatarBackground}
                                            avatarSrc={`https://api.dashblocks.org/users/avatars/${userData.profile.avatarId}?t=${avatarCacheBuster}`}
                                            canSave={['dash-supporter', 'dt-moderator', 'dashteam'].includes(session.role)}
                                            user={userData}
                                            onClose={() => setAppearanceOpen(false)}
                                            onSaved={applyAppearance}
                                        />
                                    )}
                                    {!isMyProfile && <Button
                                        className={styles.followButton}
                                        disabled={followButtonDisabled}
                                        onClick={handleClickFollowButton}
                                    >
                                        {followButtonDisabled ? (
                                            <Spinner
                                                className={styles.spinner}
                                                small
                                            />
                                        ) : (isFollowing ? (
                                            <FormattedMessage
                                                defaultMessage="Unfollow"
                                                description="Unfollow button on user's profile"
                                                id="dash.user.unfollow"
                                            />
                                        ) : (
                                            <FormattedMessage
                                                defaultMessage="Follow"
                                                description="Follow button on user's profile"
                                                id="dash.user.follow"
                                            />
                                        ))}
                                    </Button>}
                                    <div className={styles.userInfoRow}>
                                        <FormattedMessage
                                            defaultMessage="Joined: {date}"
                                            description="User's account registration date"
                                            id="dash.user.joinedAt"
                                            values={{
                                                date: joinDate ?
                                                    relativeTimeSupported() ?
                                                        (
                                                            <span title={`${props.intl.formatDate(joinDate)}, ${props.intl.formatTime(joinDate)}`}>
                                                                <FormattedRelative value={joinDate} />
                                                            </span>
                                                        ) :
                                                        (<FormattedDate value={joinDate} />) :
                                                    '?'
                                            }}
                                        />
                                        <FormattedMessage
                                            defaultMessage="Last Active: {date}"
                                            description="User's last active date"
                                            id="dash.user.lastActive"
                                            values={{
                                                date: lastActiveDate ?
                                                    relativeTimeSupported() ?
                                                        (
                                                            <span title={`${props.intl.formatDate(lastActiveDate)}, ${props.intl.formatTime(lastActiveDate)}`}>
                                                                <FormattedRelative value={lastActiveDate} />
                                                            </span>
                                                        ) :
                                                        (<FormattedDate value={lastActiveDate} />) :
                                                    '?'
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className={styles.section}>
                                <h4>
                                    <FormattedMessage
                                        defaultMessage="Description"
                                        description="User's description section title on user's profile"
                                        id="dash.home.tab.description"
                                    />
                                </h4>
                                {isMyProfile || session?.role === 'dashteam' || session?.role === 'dt-moderator' ? (
                                    <BufferedInput
                                        className={styles.descriptionField}
                                        maxLength="1000"
                                        multiline
                                        // eslint-disable-next-line max-len
                                        placeholder={props.intl.formatMessage(userData.role === 'dasher' ? messages.descriptionInputPlaceholderForDasher : messages.descriptionInputPlaceholder)}
                                        tabIndex="0"
                                        value={userData.profile.description}
                                        onSubmit={handleChangeDescription}
                                        disabled={descriptionDisabled}
                                    />
                                ) : (
                                    <div className={styles.description}>
                                        <p>
                                            {userData.profile.description ?
                                                decorate(userData.profile.description, true) : (
                                                    <i>{props.intl.formatMessage(messages.descriptionPlaceholder)}</i>
                                                )
                                            }
                                        </p>
                                    </div>
                                )}
                            </div>

                            {session?.role !== 'dasher' && (
                                <div className={styles.section}>
                                    {links.map((link, index) => (
                                        <div
                                            key={index}
                                            className={styles.userLinkItem}
                                        >
                                            <img
                                                className={styles.userLinkIcon}
                                                draggable={false}
                                                src={linkIcon}
                                            />
                                            <a
                                                href={link.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                {link.label || 'Link'}
                                            </a>
                                            {isMyProfile && (
                                                <>
                                                    <button
                                                        className={styles.userLinkButton}
                                                        // eslint-disable-next-line react/jsx-no-bind
                                                        onClick={() => handleUpdateLink(index)}
                                                        disabled={linksActionDisabled}
                                                    >
                                                        <img
                                                            src={editIcon}
                                                            alt="Update link"
                                                            draggable={false}
                                                        />
                                                    </button>
                                                    <button
                                                        className={styles.userLinkButton}
                                                        // eslint-disable-next-line react/jsx-no-bind
                                                        onClick={() => handleRemoveLink(index)}
                                                        disabled={linksActionDisabled}
                                                    >
                                                        <img
                                                            src={deleteIcon}
                                                            alt="Remove"
                                                            draggable={false}
                                                        />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    ))}
    
                                    {isMyProfile && links.length < 5 && (
                                        <div className={styles.userLinkItem}>
                                            <img
                                                className={styles.userLinkIcon}
                                                draggable={false}
                                                src={linkIcon}
                                            />
                                            <Button
                                                className={styles.setRecommendedProjectButton}
                                                disabled={linksActionDisabled}
                                                onClick={handleAddLink}
                                            >
                                                {linksActionDisabled ? (
                                                    <Spinner
                                                        className={styles.spinner}
                                                        small
                                                    />
                                                ) : (
                                                    <FormattedMessage
                                                        defaultMessage="Add link"
                                                        description="Button text for adding a new link on user's profile"
                                                        id="dash.user.myLinks.add"
                                                    />
                                                )}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className={styles.section}>
                                <h4>
                                    <FormattedMessage
                                        defaultMessage="Achievements"
                                        description="User's achievements section title on user's profile"
                                        id="dash.user.achievements"
                                    />
                                </h4>
                                <div className={styles.achievements}>
                                    {achievements.length > 0 ? (
                                        <div className={styles.achievementList}>
                                            {achievements.map((achievement, index) => (
                                                <div
                                                    className={styles.achievement}
                                                    key={index}
                                                >
                                                    {getAchievement(achievement)}
                                                    <div className={styles.achievementDate}>
                                                        {achievement.date ?
                                                            relativeTimeSupported() ?
                                                                (
                                                                    <span title={`${props.intl.formatDate(new Date(achievement.date))}, ${props.intl.formatTime(new Date(achievement.date))}`}>
                                                                        <FormattedRelative value={new Date(achievement.date)} />
                                                                    </span>
                                                                ) :
                                                                (<FormattedDate value={new Date(achievement.date)} />) :
                                                            '?'}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <FormattedMessage
                                            defaultMessage="The user has no achievements"
                                            description="Placeholder text when the user has no achievements"
                                            id="dash.user.achievements.placeholder"
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div className={styles.userMain}>
                        <div className={styles.userRecommendedAndActions}>
                            {(userData.profile.recommendedProject?.id || isMyProfile) && (
                                <div className={styles.section}>
                                    <h2>
                                        <FormattedMessage
                                            defaultMessage="Recommended Project"
                                            description="User's recommended project section title on user's profile"
                                            id="dash.user.recommendedProject"
                                        />
                                    </h2>
                                    {userData.profile.recommendedProject?.id && (
                                        <div
                                            className={styles.recommendedProject}
                                            title={props.intl.formatMessage(messages.hoverText, {
                                                author: userData.username,
                                                title: userData.profile.recommendedProject.name || 'Unknown'
                                            })}
                                            // eslint-disable-next-line react/jsx-no-bind, max-len
                                            onClick={() => window.open(`./#${userData.profile.recommendedProject.id}`, '_blank')}
                                        >
                                            <img
                                                draggable={false}
                                                src={`https://api.dashblocks.org/projects/thumbnails/${userData.profile.recommendedProject.thumbnailId || 1}`}
                                                alt={userData.profile.recommendedProject.id}
                                            />
                                            <h4>{userData.profile.recommendedProject.name || 'Unknown'}</h4>
                                        </div>
                                    )}
                                    {isMyProfile && (
                                        <Button
                                            className={styles.setRecommendedProjectButton}
                                            disabled={recommendProjectButtonDisabled}
                                            onClick={handleSetRecommendedProject}
                                        >
                                            {recommendProjectButtonDisabled ? (
                                                <Spinner
                                                    className={styles.spinner}
                                                    small
                                                />
                                            ) : (
                                                <FormattedMessage
                                                    defaultMessage="Set recommended project"
                                                    description="Button text for setting recommended project on user's profile"
                                                    id="dash.user.recommendedProject.set"
                                                />
                                            )}
                                        </Button>
                                    )}
                                </div>
                            )}
                            <div className={styles.section}>
                                <h2>
                                    <FormattedMessage
                                        defaultMessage="What I've Been Doing"
                                        description="User's recent actions section title on user's profile"
                                        id="dash.user.recentActions"
                                    />
                                </h2>
                                {actions.length > 0 ? (
                                    <div className={styles.actionsGrid}>
                                        {actions.map((action, index) => (
                                            <div
                                                key={index}
                                                className={styles.actionContent}
                                            >
                                                {getActionContent(action)}
                                                <div className={styles.actionDate}>
                                                    {action.date ?
                                                        relativeTimeSupported() ?
                                                            (
                                                                <span title={`${props.intl.formatDate(new Date(action.date))}, ${props.intl.formatTime(new Date(action.date))}`}>
                                                                    <FormattedRelative value={new Date(action.date)} />
                                                                </span>
                                                            ) :
                                                            (<FormattedDate value={new Date(action.date)} />) :
                                                        '?'}
                                                </div>
                                            </div>
                                        ))}
                                        {hasMoreActions && (
                                            <Button
                                                className={styles.loadMoreButton}
                                                onClick={handleLoadMoreActions}
                                                disabled={actionsLoading}
                                            >
                                                {actionsLoading ? (
                                                    <Spinner
                                                        className={styles.spinner}
                                                        small
                                                    />
                                                ) : (
                                                    <FormattedMessage
                                                        defaultMessage="Load more"
                                                        description="Button text for loading more items on user's profile"
                                                        id="dash.messages.loadMore"
                                                    />
                                                )}
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    <FormattedMessage
                                        defaultMessage="This user has no recent actions"
                                        description="Placeholder text when the user has no recent actions"
                                        id="dash.user.recentActions.placeholder"
                                    />
                                )}
                            </div>
                        </div>

                        <div className={styles.section}>
                            <div className={styles.sectionHeader}>
                                <h2>
                                    <FormattedMessage
                                        defaultMessage="Projects ({projectsCount})"
                                        description="Projects section title on user's profile"
                                        id="dash.user.projects"
                                        values={{
                                            projectsCount: userData.profile.stats.projects
                                        }}
                                    />
                                </h2>
                                {projects.length > 0 && (
                                    <a
                                        onClick={() => window.open(`./search?q=author%3A${encodeURIComponent(userData.username)}`, '_blank')}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.viewAllLink}
                                    >
                                        <FormattedMessage
                                            defaultMessage="View all"
                                            description="Link text for viewing all items on user's profile"
                                            id="dash.user.viewAll"
                                        />
                                    </a>
                                )}
                            </div>
                            <div className={styles.projectGrid}>
                                {projects.length > 0 ? projects.map(project => (
                                    <div
                                        key={project.id}
                                        className={styles.projectCard}
                                        title={props.intl.formatMessage(messages.hoverText, {
                                            author: userData.username,
                                            title: project.name
                                        })}
                                        // eslint-disable-next-line react/jsx-no-bind
                                        onClick={() => window.open(`./#${project.id}`, '_blank')}
                                    >
                                        <div className={styles.thumbWrapper}>
                                            <img
                                                draggable={false}
                                                src={`https://api.dashblocks.org/projects/thumbnails/${project.thumbnailId || 1}`}
                                                alt={project.id}
                                            />
                                        </div>
                                        <div className={styles.projectInfo}>
                                            <h4>{project.name}</h4>
                                            <p>
                                                <FormattedMessage
                                                    defaultMessage="by {author}"
                                                    description="Displayed under project title to credit creator"
                                                    id="tw.studioview.authorAttribution"
                                                    values={{
                                                        author: userData.username
                                                    }}
                                                />
                                            </p>
                                        </div>
                                    </div>
                                )) : (
                                    <FormattedMessage
                                        defaultMessage="This user has no projects"
                                        description="Placeholder text when the user has no projects"
                                        id="dash.user.projects.placeholder"
                                    />
                                )}
                            </div>
                        </div>

                        <div className={styles.section}>
                            <div className={styles.sectionHeader}>
                                <h2>
                                    <FormattedMessage
                                        defaultMessage="Studios ({studiosCount})"
                                        description="Studios section title on user's profile"
                                        id="dash.user.studios"
                                        values={{
                                            studiosCount: userData.profile.stats.studios
                                        }}
                                    />
                                </h2>
                                {studios.length > 0 && (
                                    <a
                                        onClick={() => window.open(`./search?q=owner%3A${encodeURIComponent(userData.username)}&type=studios`, '_blank')}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.viewAllLink}
                                    >
                                        <FormattedMessage
                                            defaultMessage="View all"
                                            description="Link text for viewing all items on user's profile"
                                            id="dash.user.viewAll"
                                        />
                                    </a>
                                )}
                            </div>
                            <div className={styles.studioGrid}>
                                {studios.length > 0 ? studios.map(studio => (
                                    <div
                                        key={studio.id}
                                        className={styles.studioCard}
                                        title={props.intl.formatMessage(messages.hoverText, {
                                            author: studio.owner.username,
                                            title: studio.name
                                        })}
                                        // eslint-disable-next-line react/jsx-no-bind
                                        onClick={() => window.open(`./studio#${studio.id}`, '_blank')}
                                    >
                                        <div className={styles.studioThumbWrapper}>
                                            <img
                                                draggable={false}
                                                src={`https://api.dashblocks.org/studios/thumbnails/${studio.thumbnailId || 1}`}
                                                alt={studio.id}
                                            />
                                        </div>
                                        <div className={styles.studioInfo}>
                                            <h4>{studio.name}</h4>
                                            <p>
                                                <FormattedMessage
                                                    defaultMessage="by {author}"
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
                                        defaultMessage="This user has no studios"
                                        description="Placeholder text when the user has no studios"
                                        id="dash.user.studios.placeholder"
                                    />
                                )}
                            </div>
                        </div>

                        <div className={styles.section}>
                            <div className={styles.sectionHeader}>
                                <h2>
                                    <FormattedMessage
                                        defaultMessage="Followers ({followersCount})"
                                        description="Followers section title on user's profile"
                                        id="dash.user.followers"
                                        values={{
                                            followersCount: userData.profile.stats.followers
                                        }}
                                    />
                                </h2>
                                {followers.length > 0 && (
                                    <a
                                        onClick={() => window.open(`./user-followers#${userData.username}`, '_blank')}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.viewAllLink}
                                    >
                                        <FormattedMessage
                                            defaultMessage="View all"
                                            description="Link text for viewing all items on user's profile"
                                            id="dash.user.viewAll"
                                        />
                                    </a>
                                )}
                            </div>
                            <div className={styles.followList}>
                                {followers.length > 0 ? followers.map(follower => (
                                    <div
                                        key={follower.id}
                                        className={styles.followCard}
                                        // eslint-disable-next-line react/jsx-no-bind
                                        onClick={() => window.open(`./user#${follower.id}`, '_blank')}
                                    >
                                        <FramedAvatar
                                            avatarSrc={`https://api.dashblocks.org/users/avatars/${follower.profile.avatarId}`}
                                            avatarClassName={styles.followAvatar}
                                            className={styles.followAvatarContainer}
                                            frameId={follower.profile.avatarFrame}
                                        />
                                        <span className={styles.followUsername}>{follower.username}</span>
                                    </div>
                                )) : (
                                    <FormattedMessage
                                        defaultMessage="This user has no followers"
                                        description="Placeholder text when the user has no followers"
                                        id="dash.user.followers.placeholder"
                                    />
                                )}
                            </div>
                        </div>

                        <div className={styles.section}>
                            <div className={styles.sectionHeader}>
                                <h2>
                                    <FormattedMessage
                                        defaultMessage="Following ({followingCount})"
                                        description="Following section title on user's profile"
                                        id="dash.user.following"
                                        values={{
                                            followingCount: userData.profile.stats.following
                                        }}
                                    />
                                </h2>
                                {following.length > 0 && (
                                    <a
                                        onClick={() => window.open(`./user-following#${userData.username}`, '_blank')}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.viewAllLink}
                                    >
                                        <FormattedMessage
                                            defaultMessage="View all"
                                            description="Link text for viewing all items on user's profile"
                                            id="dash.user.viewAll"
                                        />
                                    </a>
                                )}
                            </div>
                            <div className={styles.followList}>
                                {following.length > 0 ? following.map(followed => (
                                    <div
                                        key={followed.id}
                                        className={styles.followCard}
                                        // eslint-disable-next-line react/jsx-no-bind
                                        onClick={() => window.open(`./user#${followed.id}`, '_blank')}
                                    >
                                        <FramedAvatar
                                            avatarSrc={`https://api.dashblocks.org/users/avatars/${followed.profile.avatarId}`}
                                            avatarClassName={styles.followAvatar}
                                            className={styles.followAvatarContainer}
                                            frameId={followed.profile.avatarFrame}
                                        />
                                        <span className={styles.followUsername}>{followed.username}</span>
                                    </div>
                                )) : (
                                    <FormattedMessage
                                        defaultMessage="This user is not following anyone"
                                        description="Placeholder text when the user is not following anyone"
                                        id="dash.user.following.placeholder"
                                    />
                                )}
                            </div>
                        </div>
                        <Comments
                            key={userData.id}
                            className={styles.section}
                            headerClassName={styles.sectionHeader}
                            scope="users"
                            session={session}
                            targetId={String(userData.id)}
                        />
                    </div>
                </div>
                <Footer />
            </div>
        </>
    );
    /* eslint-enable react/jsx-no-bind, max-len */
};

User.propTypes = {
    intl: intlShape,
    isRtl: PropTypes.bool,
    updateSession: PropTypes.func.isRequired
};

const mapStateToProps = state => ({
    isRtl: state.locales.isRtl
});

const mapDispatchToProps = dispatch => ({
    updateSession: session => dispatch(setDashSession(session))
});

const ConnectedUser = injectIntl(connect(
    mapStateToProps,
    mapDispatchToProps
)(User));

const WrappedUser = AppStateHOC(ConnectedUser);

render(<WrappedUser />);
