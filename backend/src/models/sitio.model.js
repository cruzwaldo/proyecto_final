import mongoose from 'mongoose';

const sitioSchema = new mongoose.Schema(
  {
    siteNumber: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    assetName: {
      type: String,
      required: [true, 'El ASSET NAME es obligatorio'],
      unique: true,
      trim: true,
      index: true,
    },
    towerSiteType: {
      type: String,
      trim: true,
      default: '',
    },
    towerHeight: {
      type: String,
      trim: true,
      default: '',
    },
    department: {
      type: String,
      trim: true,
      default: '',
    },
    municipality: {
      type: String,
      trim: true,
      default: '',
    },
    regionOperativa: {
      type: String,
      trim: true,
      default: '',
    },
    decimalLatitude: {
      type: Number,
      default: null,
    },
    decimalLongitude: {
      type: Number,
      default: null,
    },
    direccion: {
      type: String,
      trim: true,
      default: '',
    },
    sourceFile: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Sitio = mongoose.model('Sitio', sitioSchema);
