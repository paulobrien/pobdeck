import type { SIGN_INS } from './request.js'

type Kind = (typeof SIGN_INS)[number]

/** A start for a service that many people have. It only fills in the form. */
export interface Template {
  name: string
  address: string
  signIn: Kind
  readings: { name: string; path: string }[]
}

export const TEMPLATES: Template[] = [
  {
    name: 'Home Assistant',
    address: '',
    signIn: 'bearer',
    readings: [{ name: 'Temperature', path: '/api/states/sensor.temperature' }],
  },
  {
    name: 'GitHub',
    address: 'https://api.github.com',
    signIn: 'bearer',
    readings: [{ name: 'My issues', path: '/issues?per_page=30' }],
  },
  {
    name: 'Open-Meteo',
    address: 'https://api.open-meteo.com',
    signIn: 'none',
    readings: [
      {
        name: 'Weather',
        path: '/v1/forecast?latitude=51.5&longitude=-0.12&current=temperature_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto',
      },
    ],
  },
]
