import apiErrors from "./apiErrors";
import auth from "./auth";
import availability from "./availability";
import chat from "./chat";
import common from "./common";
import counties from "./counties";
import dashboard from "./dashboard";
import explore from "./explore";
import help from "./help";
import homeDetails from "./homeDetails";
import homes from "./homes";
import landing from "./landing";
import likedHomes from "./likedHomes";
import matches from "./matches";
import myHome from "./myHome";
import nav from "./nav";
import notifications from "./notifications";
import photos from "./photos";
import profile from "./profile";
import swaps from "./swaps";
import terms from "./terms";

import type en from "../en";
import type { Messages } from "../types";

const ro: Messages<typeof en> = {
    apiErrors,
    auth,
    availability,
    chat,
    common,
    counties,
    dashboard,
    explore,
    help,
    homeDetails,
    homes,
    landing,
    likedHomes,
    matches,
    myHome,
    nav,
    notifications,
    photos,
    profile,
    swaps,
    terms,
};

export default ro;
