import React from 'react';
import PropTypes from 'prop-types';
import bindAll from 'lodash.bindall';
import {APP_NAME} from '../../lib/brand';
import {isScratchDesktop} from '../../lib/isScratchDesktop';
import CloseButton from '../close-button/close-button.jsx';
import * as styles from './tw-news.css';
import {isNewYearMode} from '../dash-new-year-mode/new-year-mode.jsx';

import zipprIcon from './zippr.png';

const getIsClosedInLocalStorage = (key, id) => {
    try {
        return localStorage.getItem(key) === id;
    } catch (e) {
        return false;
    }
};

const markAsClosedInLocalStorage = (key, id) => {
    try {
        localStorage.setItem(key, id);
    } catch (e) {
        // ignore
    }
};

class TWNews extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleToggleNewYearMode',
            'handleClose'
        ]);
        this.state = {
            closed: getIsClosedInLocalStorage(props.item, props.id)
        };
    }
    handleToggleNewYearMode () {
        if (isNewYearMode()) {
            localStorage.setItem('dash-new-year-mode', false);
        } else {
            localStorage.setItem('dash-new-year-mode', true);
        }
        window.location.reload();
    }
    handleClose () {
        markAsClosedInLocalStorage(this.props.item, this.props.id);
        this.setState({
            closed: true
        }, () => {
            window.dispatchEvent(new Event('resize'));
        });
    }
    render () {
        if (this.state.closed || isScratchDesktop()) {
            return null;
        }
        return (
            <>
                {this.props.id === 'new-compiler' && (<div className={styles.news}>
                    <div className={styles.content}>
                        <div className={styles.text}>
                            {/* eslint-disable-next-line max-len */}
                            {`We rewrote the ${APP_NAME} compiler to make projects run even faster. Bugs are possible. `}
                            <a
                                href="https://dashblocks.org/docs/new-compiler"
                                target="_blank"
                                rel="noreferrer"
                            >
                                {'Learn more.'}
                            </a>
                            {' '}
                            <a
                                href="https://dashblocks.org/old-compiler"
                                target="_blank"
                                rel="noreferrer"
                            >
                                {'Old compiler.'}
                            </a>
                        </div>
                    </div>
                    <CloseButton
                        className={styles.close}
                        onClick={this.handleClose}
                    />
                </div>)}
                {this.props.id === 'dev-version' && (<div className={styles.news}>
                    <div className={styles.content}>
                        <div className={styles.text}>
                            {/* eslint-disable-next-line max-len */}
                            {`This is a "Dev" version of ${APP_NAME}. Please do not use this version for real projects, as it may break your projects! `}
                            <a
                                href="https://dashblocks.org"
                                rel="noreferrer"
                            >
                                {'Main version.'}
                            </a>
                        </div>
                    </div>
                    <CloseButton
                        className={styles.close}
                        onClick={this.handleClose}
                    />
                </div>)}
                {this.props.id === 'new-year' && (<div className={styles.news}>
                    <div className={styles.content}>
                        <div className={styles.text}>
                            {/* eslint-disable-next-line max-len */}
                            {'Happy New Year! Participate in '}
                            <a
                                href="https://dashblocks.org/studio#129"
                                target="_blank"
                                rel="noreferrer"
                            >
                                {'Dash New Year Game-Jam Event'}
                            </a>
                            {', and enjoy the festive theme while it lasts! '}
                            <button
                                onClick={this.handleToggleNewYearMode}
                                className={styles.linkStyle}
                            >
                                {isNewYearMode() ? 'Switch to normal mode.' : 'Switch to new year mode.'}
                            </button>
                        </div>
                    </div>
                    <CloseButton
                        className={styles.close}
                        onClick={this.handleClose}
                    />
                </div>)}
                {this.props.id === 'support' && (<div className={styles.news}>
                    <div className={styles.content}>
                        <div className={styles.text}>
                            {/* eslint-disable-next-line max-len */}
                            {'Support development, help us host community, and get exclusive benefits by '}
                            <a
                                href="support"
                                rel="noreferrer"
                            >
                                {'supporting us'}
                            </a>
                            {'!'}
                        </div>
                    </div>
                    <CloseButton
                        className={styles.close}
                        onClick={this.handleClose}
                    />
                </div>)}
                {this.props.id === 'collab-zippr' && (<div className={styles.news}>
                    <div className={styles.content}>
                        <img
                            src={zipprIcon}
                            draggable={false}
                            className={styles.icon}
                            width={20}
                            height={20}
                        />
                        <div className={styles.text}>
                            <b>{'Dash x zippr '}</b>
                            {`collaboration! Enjoy the festive theme while it lasts. Also you can `}
                            <a
                                href="https://www.zipprpj.website/#/"
                                target="_blank"
                                rel="noreferrer"
                            >
                                {'check zippr out.'}
                            </a>
                        </div>
                    </div>
                    <CloseButton
                        className={styles.close}
                        onClick={this.handleClose}
                    />
                </div>)}
            </>
        );
    }
}
TWNews.propTypes = {
    id: PropTypes.string.isRequired,
    item: PropTypes.string.isRequired
};

export default TWNews;
