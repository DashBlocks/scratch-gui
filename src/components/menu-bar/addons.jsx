import React from 'react';
import PropTypes from 'prop-types';
import {FormattedMessage} from 'react-intl';
import {MenuItem} from '../menu/menu.jsx';
import icon from './addons.svg';
import * as styles from './settings-menu.css';

const Addons = props => (
    <MenuItem onClick={props.onClick}>
        <div className={styles.option}>
            <img
                src={icon}
                draggable={false}
                width={24}
                height={24}
                alt=""
            />
            <FormattedMessage
                defaultMessage="Addons"
                description="Button in menu bar under settings to open addon settings"
                id="tw.menuBar.addons"
            />
        </div>
    </MenuItem>
);

Addons.propTypes = {
    onClick: PropTypes.func
};

export default Addons;
