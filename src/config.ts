// Le nom de l'application se change à un seul endroit : app.config.json (champ « name »).
import cfg from "../app.config.json";
export const APP_NAME = cfg.name;
export const SLOGAN = cfg.slogan;
