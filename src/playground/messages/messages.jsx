import classNames from 'classnames';
import PropTypes from 'prop-types';
import React, {useState, useEffect} from 'react';
import {connect} from 'react-redux';
import {FormattedMessage, FormattedDate, FormattedRelative, defineMessages, injectIntl, intlShape} from 'react-intl';
import AppStateHOC from '../../lib/app-state-hoc.jsx';
import render from '../app-target';
import * as styles from './messages.css';
import * as commentStyles from '../../components/dash-comments/comments.css';
import decorate from '../../lib/decorate-text.jsx';
import FramedAvatar from '../../components/dash-framed-avatar/framed-avatar.jsx';

import Spinner from '../../components/spinner/spinner.jsx';
import {Footer} from '../render-interface.jsx';
import Button from '../../components/button/button.jsx';
import LazyMenuBar from '../../components/menu-bar/lazy-menu-bar.jsx';
import {APP_NAME} from '../../lib/brand';
import {applyGuiColors} from '../../lib/themes/guiHelpers';
import {detectTheme} from '../../lib/themes/themePersistance';
import getSession, {requestDashApi} from '../../lib/dash-api';
import {setSession} from '../../reducers/dash';

import firedIcon from './icon--fired.svg';
import commentedIcon from './icon--commented.svg';
import forkedIcon from './icon--forked.svg';
import featuredIcon from './icon--featured.svg';
import promotedIcon from './icon--promoted.svg';
import demotedIcon from './icon--demoted.svg';
import newFollowerIcon from './icon--new-follower.svg';

/* eslint-disable react/jsx-no-literals */

const theme = detectTheme();
applyGuiColors(theme);

// Browser support is not perfect yet
const isCommentMessage = message => [
    'project-commented', 'profile-commented', 'studio-commented', 'comment-replied'
].includes(message.type);

const relativeTimeSupported = () => typeof Intl !== 'undefined' && typeof Intl.RelativeTimeFormat !== 'undefined';

const messages = defineMessages({
    title: {
        defaultMessage: 'Messages',
        description: 'Title of /messages page',
        id: 'dash.messages.title'
    },
    donationPage: {
        defaultMessage: 'donation page',
        description: 'Label for link to read donation page in promotedDashSupporter message',
        id: 'dash.messages.promotedDashSupporter.donationPage'
    },
    setDescription: {
        defaultMessage: 'set a description',
        description: 'Label for link to set profile description in promotedDasherPlus message',
        id: 'dash.messages.promotedDasherPlus.setDescription'
    },
    creatingProject: {
        defaultMessage: 'creating a project',
        description: 'Label for link to create a project in joined message',
        id: 'dash.messages.joined.creatingProject'
    },
    exploringOthers: {
        defaultMessage: 'exploring other projects',
        description: 'Label for link to explore projects in joined message',
        id: 'dash.messages.joined.exploringOthers'
    }
});

const Messages = props => {
    const [userData, setUserData] = useState(null);
    const [userMessages, setUserMessages] = useState([]);
    const [markAllAsReadButtonDisabled, setMarkAllAsReadButtonDisabled] = useState(false);
    const [limit, _] = useState(40);
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(true);
    const [loadMoreButtonDisabled, setLoadMoreButtonDisabled] = useState(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchMessages = async currentOffset => {
        setLoadMoreButtonDisabled(true);
        try {
            const messagesRes = await requestDashApi(`/session/messages?limit=${limit}&offset=${currentOffset}`, {
                credentials: 'include'
            });
            if (!messagesRes.ok) throw new Error('Failed to fetch messages');
            const messagesData = await messagesRes.json();
            if (!messagesData.ok) throw new Error(messagesData.error);
            setUserMessages(prevUserMessages => [...prevUserMessages, ...messagesData.messages]);
            setHasMore(messagesData.messages.length === limit);
        } catch (catchedError) {
            setError(catchedError.message);
        } finally {
            setLoading(false);
            setLoadMoreButtonDisabled(false);
        }
    };

    useEffect(() => {
        document.title = `${props.intl.formatMessage(messages.title)} - ${APP_NAME}`;

        setLoading(true);
        const fetchData = async () => {
            const session = await getSession();
            if (!session || !session.id) {
                setError('Not logged in');
                setLoading(false);
                return;
            }
            setUserData(session);
            await fetchMessages(0);
            setLoading(false);
        };
        fetchData();
    }, []);

    const getMessageContent = message => {
        switch (message.type) {
        case 'joined':
            return (
                <>
                    {/* TODO: Icon */}
                    <FormattedMessage
                        defaultMessage="Welcome to Dash! Get started by {creatingProject} and {exploringOthers}"
                        description="Displayed when user joins to Dash"
                        id="dash.messages.joined"
                        values={{
                            creatingProject: <a href="editor">{props.intl.formatMessage(messages.creatingProject)}</a>,
                            exploringOthers: <a href="trending">{props.intl.formatMessage(messages.exploringOthers)}</a>
                        }}
                    />
                </>
            );
        case 'fired':
            return (
                <>
                    <img
                        className={styles.messageIcon}
                        src={firedIcon}
                        draggable={false}
                    />
                    <FormattedMessage
                        defaultMessage="{user} fired your project {project}"
                        description="Displayed when someone fired user's project"
                        id="dash.messages.fired"
                        values={{
                            user: <a href={`user#${message.user.username}`}>{message.user.username}</a>,
                            project: <a href={`/#${message.id}`}>{message.name}</a>
                        }}
                    />
                </>
            );
        case 'project-commented':
        case 'profile-commented':
        case 'studio-commented':
        case 'comment-replied': {
            const page = message.target || message.project;
            const path = {projects: '/', users: 'user', studios: 'studio?tab=comments'}[message.scope || 'projects'];
            const user = <a href={`user#${message.user.id}`}>{message.user.username}</a>;
            const place = <a href={`${path}#${page.id}`}>{page.name}</a>;
            return (
                <div className={styles.commentHeading}>
                    <img
                        alt=""
                        className={styles.messageIcon}
                        src={commentedIcon}
                        draggable={false}
                    />
                    {message.type === 'comment-replied' && (
                        <FormattedMessage
                            id="dash.messages.commentReplied"
                            defaultMessage="{user} replied to your comment on {place}"
                            description="Notification sent to the author of the comment being answered"
                            values={{user, place}}
                        />
                    )}
                    {message.type === 'profile-commented' && (
                        <FormattedMessage
                            id="dash.messages.profileCommented"
                            defaultMessage="{user} commented on your profile {place}"
                            description="Notification about a new profile comment"
                            values={{user, place}}
                        />
                    )}
                    {message.type === 'studio-commented' && (
                        <FormattedMessage
                            id="dash.messages.studioCommented"
                            defaultMessage="{user} commented on your studio {place}"
                            description="Notification about a new studio comment"
                            values={{user, place}}
                        />
                    )}
                    {message.type === 'project-commented' && (
                        <FormattedMessage
                            defaultMessage="{user} commented on your project {project}"
                            description="Notification about a new project comment"
                            id="dash.messages.projectCommented"
                            values={{user, project: place}}
                        />
                    )}
                </div>
            );
        }
        case 'project-forked':
            return (
                <>
                    <img
                        className={styles.messageIcon}
                        src={forkedIcon}
                        draggable={false}
                    />
                    <FormattedMessage
                        defaultMessage="{user} forked your project {project}, {checkItOut}!"
                        description="Displayed when someone forked user's project"
                        id="dash.messages.projectForked"
                        values={{
                            user: <a href={`user#${message.user.username}`}>{message.user.username}</a>,
                            project: <a href={`/#${message.project.id}`}>{message.project.name}</a>,
                            checkItOut: (
                                <>
                                    <a href={`/#${message.fork.id}`}>
                                        <FormattedMessage
                                            defaultMessage="check it out"
                                            description="Link to project's fork"
                                            id="dash.messages.projectForked.checkItOut"
                                        />
                                    </a>
                                </>
                            )
                        }}
                    />
                </>
            );
        case 'featured':
            return (
                <>
                    <img
                        className={styles.messageIcon}
                        src={featuredIcon}
                        draggable={false}
                    />
                    <FormattedMessage
                        defaultMessage="Your project {project} got featured!"
                        description="Displayed when user's project is featured"
                        id="dash.messages.featured"
                        values={{
                            project: <a href={`/#${message.id}`}>{message.name}</a>
                        }}
                    />
                </>
            );
        case 'promoted': {
            if (message.role === 'dash-supporter') {
                return (
                    <>
                        <img
                            className={styles.messageIcon}
                            src={promotedIcon /* TODO: Maybe other icon? */}
                            draggable={false}
                        />
                        <FormattedMessage
                            // eslint-disable-next-line max-len
                            defaultMessage="Thank you for your support, you are now Dash Supporter! Now you have exclusive benefits, read {donationPage} to learn more about this role"
                            description="Displayed when user got demoted to Dasher role"
                            id="dash.messages.promotedDashSupporter"
                            values={{
                                donationPage: <a href="support">{props.intl.formatMessage(messages.donationPage)}</a>
                            }}
                        />
                    </>
                );
            } else if (message.role === 'dasher+') {
                return (
                    <>
                        <img
                            className={styles.messageIcon}
                            src={promotedIcon}
                            draggable={false}
                        />
                        <FormattedMessage
                            // eslint-disable-next-line max-len
                            defaultMessage="Congrats! You are now Dasher, now you can {setDescription} in your profile and upload projects with custom extensions"
                            description="Displayed when user got promoted to Dasher+ role"
                            id="dash.messages.promotedDasherPlus"
                            values={{
                                setDescription: (
                                    <a href={`user#${userData.username}`}>
                                        {props.intl.formatMessage(messages.setDescription)}
                                    </a>
                                )
                            }}
                        />
                    </>
                );
            } else if (message.role === 'dasher') {
                return (
                    <>
                        <img
                            className={styles.messageIcon}
                            src={demotedIcon}
                            draggable={false}
                        />
                        <FormattedMessage
                            defaultMessage="You got demoted to New Dasher role"
                            description="Displayed when user got demoted to Dasher role"
                            id="dash.messages.demotedDasher"
                        />
                    </>
                );
            }
            break;
        }
        case 'new-follower': {
            return (
                <>
                    <img
                        className={styles.messageIcon}
                        src={newFollowerIcon}
                        draggable={false}
                    />
                    <FormattedMessage
                        defaultMessage="{user} is now following you"
                        description="Displayed when someone starts following the user"
                        id="dash.messages.newFollower"
                        values={{
                            user: <a href={`user#${message.user.username}`}>{message.user.username}</a>
                        }}
                    />
                </>
            );
        }
        default:
            return (
                <FormattedMessage
                    defaultMessage="Unknown message type"
                    description="Displayed when a message has an unknown type"
                    id="dash.messages.unknownMessageType"
                />
            );
        }
    };

    const handleClickMarkAllAsReadButton = async () => {
        setMarkAllAsReadButtonDisabled(true);
        try {
            const res = await requestDashApi('/session/messages/mark-all-as-read', {
                method: 'POST',
                credentials: 'include'
            });
            if (!res.ok) throw new Error('Failed to mark all messages as read');
            const data = await res.json();
            if (!data.ok) throw new Error(data.error);
            setUserData(prevUserData => ({
                ...prevUserData,
                profile: {
                    ...prevUserData.profile,
                    unreadMessages: 0
                }
            }));
            const session = await getSession();
            setSession(session);
        } catch (catchedError) {
            setError(catchedError.message);
        } finally {
            setMarkAllAsReadButtonDisabled(false);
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
    if (!userData || !userMessages) {
        return (
            <>
                <LazyMenuBar />
                <div>Failed to load user data</div>
                <Footer />
            </>
        );
    }

    return (
        <>
            <LazyMenuBar />
            <div
                className={styles.container}
                dir={props.isRtl ? 'rtl' : 'ltr'}
            >
                <div className={styles.messagesWrapper}>
                    <div className={styles.section}>
                        <h2>
                            <FormattedMessage
                                defaultMessage="Messages"
                                description="Title of /messages page"
                                id="dash.messages.title"
                            />
                        </h2>
                        {userData.profile.unreadMessages > 0 && (
                            <Button
                                className={styles.markAllAsReadButton}
                                disabled={markAllAsReadButtonDisabled}
                                // eslint-disable-next-line react/jsx-no-bind
                                onClick={handleClickMarkAllAsReadButton}
                            >
                                {markAllAsReadButtonDisabled ? (
                                    <Spinner
                                        className={styles.spinner}
                                        small
                                    />
                                ) : (
                                    <FormattedMessage
                                        defaultMessage="Mark all as read"
                                        description="Button text for marking all messages as read"
                                        id="dash.messages.markAllAsRead"
                                    />
                                )}
                            </Button>
                        )}
                        <div className={styles.messagesGrid}>
                            {userMessages.map((message, index) => (
                                <div
                                    key={index}
                                    className={classNames(
                                        styles.messageContent,
                                        isCommentMessage(message) ? styles.commentMessage : null,
                                        index < userData.profile.unreadMessages ? styles.unreadMessage : null
                                    )}
                                >
                                    {getMessageContent(message)}
                                    <div className={styles.messageDate}>
                                        <FormattedMessage
                                            defaultMessage="{date}"
                                            description="Displayed date for the message"
                                            id="dash.messages.date"
                                            values={{
                                                date: (message.date ? new Date(message.date) : null) ?
                                                    relativeTimeSupported() ?
                                                        (
                                                            <span
                                                                title={
                                                                    // eslint-disable-next-line max-len
                                                                    `${props.intl.formatDate(new Date(message.date))}, ${props.intl.formatTime(new Date(message.date))}`
                                                                }
                                                            >
                                                                <FormattedRelative value={message.date} />
                                                            </span>
                                                        ) :
                                                        (<FormattedDate value={new Date(message.date)} />) :
                                                    '?'
                                            }}
                                        />
                                    </div>
                                    {isCommentMessage(message) && (
                                        <div className={classNames(commentStyles.comment, styles.commentPreview)}>
                                            {message.comment ? (
                                                <>
                                                    <FramedAvatar
                                                        avatarClassName={commentStyles.avatar}
                                                        avatarSrc={
                                                            `https://api.dashblocks.org/users/avatars/${
                                                                message.comment.author.avatarId}`
                                                        }
                                                        className={commentStyles.avatarContainer}
                                                        frameId={message.comment.author.avatarFrame}
                                                    />
                                                    <div className={commentStyles.body}>
                                                        <div
                                                            className={commentStyles.bubble}
                                                            dir="auto"
                                                        >
                                                            {decorate(message.comment.content, true)}
                                                        </div>
                                                    </div>
                                                </>
                                            ) : (
                                                <FormattedMessage
                                                    id="dash.messages.commentUnavailable"
                                                    defaultMessage="This comment or its project has been deleted."
                                                    description="Comment notification whose content was removed"
                                                />
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                            {hasMore && (
                                <Button
                                    className={styles.loadMoreButton}
                                    disabled={loadMoreButtonDisabled}
                                    // eslint-disable-next-line react/jsx-no-bind
                                    onClick={() => {
                                        const newOffset = offset + limit;
                                        setOffset(newOffset);
                                        fetchMessages(newOffset);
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
                                            description="Button text for loading more messages"
                                            id="dash.messages.loadMore"
                                        />
                                    )}
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
                <Footer />
            </div>
        </>
    );
};

Messages.propTypes = {
    intl: intlShape,
    isRtl: PropTypes.bool
};

const mapStateToProps = state => ({
    isRtl: state.locales.isRtl
});

const mapDispatchToProps = () => ({});

const ConnectedMessages = injectIntl(connect(
    mapStateToProps,
    mapDispatchToProps
)(Messages));

const WrappedMessages = AppStateHOC(ConnectedMessages);

render(<WrappedMessages />);
