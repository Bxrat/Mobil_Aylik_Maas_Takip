---
name: "Bütçe — Sakin Finans Tasarım Sistemi"
description: "Midas esintili, sakinleştirici mavi tonlarda, bol boşluklu ve göz yormayan kişisel bütçe takip uygulaması tasarım sistemi."
---

## Overview

Bütçe, kullanıcıyı finansal stres ve karmaşadan uzak tutan, güven ve huzur veren minimalist bir kişisel harçlık ve bütçe takip uygulamasıdır. Midas uygulamasının modern, şık ve karanlık temasını (#0B0E14 derin siyah arka plan, #181E2C kart konteynerleri, #4D6BFE Midas mavisi ve #00C087 kazanç yeşili) ve Plus Jakarta Sans tipografisini temel alır.

## Colors

Baskın renk olarak derin gece siyahı (`#0B0E14`), kart yüzeylerinde antrasit lacivert (`#181E2C`), birincil eylem rengi olarak Midas kobalt mavisi (`#4D6BFE`) ve metinlerde yüksek kontrastlı beyaz-gri tonları kullanılır.

```yaml
colors:
  success: "#00C087"
  on-success: "#000000"
  error: "#FF4D4D"
  on-error: "#FFFFFF"
  light:
    primary: "#4D6BFE"
    on-primary: "#FFFFFF"
    primary-container: "#1E2640"
    on-primary-container: "#9DB2FF"
    secondary: "#2C3545"
    on-secondary: "#FFFFFF"
    surface: "#0B0E14"
    on-surface: "#F4F5F7"
    surface-container-low: "#121620"
    surface-container: "#181E2C"
    surface-container-high: "#222A3D"
    on-surface-variant: "#8F9CAE"
    outline: "#2B3448"
    outline-variant: "#1D2536"
```

## Typography

Modern, net ve yatırımlarda güven hissi veren **Plus Jakarta Sans** hem başlık hem de gövde metinlerinde kullanılır. Sayısal tutarlar ve tarihler `tabular-nums` ile hizalanır. Ana bakiye tutarı ekranın en belirgin odak noktasıdır.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

Samsung Galaxy S20 FE (1080 x 2400, 20:9) mobil oranlarına tam uyumlu, tek sütunlu akışkan düzen kullanılır. 4px temel adım üzerine kurulu 8px boşluk ölçeği ile kartlar ve bölümler arasında ferah nefes alma alanları bırakılır.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 20px
```

## Elevation & Depth

Soft UI yaklaşımıyla derinlik, ağır gölgeler yerine tonal yüzey katmanları (`surface` -> `surface-container-low` -> `surface-container`) ve çok hafif, neredeyse görünmez sınır çizgileriyle (`outline-variant`) sağlanır.

## Shapes

Tüm kartlar, butonlar ve giriş alanları yumuşatılmış, dostane köşe yarıçaplarına sahiptir.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Geçişler hızlı, yumuşak ve dikkat dağıtmayan niteliktedir. Yalnızca `transform`, `opacity` ve renk değişimleri canlandırılır.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Dil Türkçe, sade, samimi ve yargılayıcı olmayan bir tondadır. Para birimi daima `₺` sembolü ve binlik ayırıcı nokta ile gösterilir (örneğin `₺4.250`). Aksiyon etiketleri kısa ve nettir.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html`: `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html`: `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Drawer** → `@components/drawer.html`: `drawer-left`
- **Input Field** → `@components/input-field.html`: `input-field-text`, `input-field-icon`
- **List** → `@components/list.html`: `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
