/**
 * Deterministic client-side sample file generators so users can test every workflow
 * (Passport Photo, Shadowy Signature, Thumb Impression, Declaration, Broken RGBA PNG, Multi-Page PDF)
 * with zero external URLs or network dependencies.
 */

function canvasToFile(
  canvas: HTMLCanvasElement,
  fileName: string,
  mime: 'image/jpeg' | 'image/png',
  quality = 0.95
): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to create sample file.'));
          return;
        }
        resolve(new File([blob], fileName, { type: mime }));
      },
      mime,
      quality
    );
  });
}

export async function generateSamplePassportPhoto(): Promise<File> {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 1150;
  const ctx = c.getContext('2d')!;

  // Soft studio neutral-white backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#F6F7FA');
  bg.addColorStop(1, '#EAEEF5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  // Shoulders & formal navy blazer
  ctx.fillStyle = '#1E2A45';
  ctx.beginPath();
  ctx.ellipse(450, 1140, 340, 290, 0, Math.PI, 0, false);
  ctx.fill();

  // Crisp white collar
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(355, 865);
  ctx.lineTo(450, 995);
  ctx.lineTo(545, 865);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = '#D9A787';
  ctx.fillRect(390, 740, 120, 150);

  // Ears
  ctx.fillStyle = '#E0AE8E';
  ctx.beginPath();
  ctx.ellipse(275, 515, 28, 56, 0, 0, Math.PI * 2);
  ctx.ellipse(625, 515, 28, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head silhouette (centered inside 70-80% biometric zone)
  const skinGrad = ctx.createRadialGradient(435, 460, 40, 450, 500, 240);
  skinGrad.addColorStop(0, '#F0C5A8');
  skinGrad.addColorStop(1, '#D8A280');
  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.ellipse(450, 505, 178, 232, 0, 0, Math.PI * 2);
  ctx.fill();

  // Seamless hair silhouette
  ctx.fillStyle = '#1C1B22';
  ctx.beginPath();
  ctx.ellipse(450, 385, 186, 152, 0, Math.PI, 0, false);
  ctx.lineTo(632, 468);
  ctx.quadraticCurveTo(598, 360, 450, 355);
  ctx.quadraticCurveTo(302, 360, 268, 468);
  ctx.closePath();
  ctx.fill();

  // Eyebrows
  ctx.strokeStyle = '#1F1D24';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(342, 448);
  ctx.quadraticCurveTo(382, 434, 418, 448);
  ctx.moveTo(482, 448);
  ctx.quadraticCurveTo(518, 434, 558, 448);
  ctx.stroke();

  // Eyes (aligned along horizontal eye-line ~43% from top)
  for (const ex of [382, 518]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ex, 488, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2B211B';
    ctx.beginPath();
    ctx.arc(ex, 488, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + 3, 485, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle nose bridge & mouth
  ctx.strokeStyle = '#B87E5E';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(450, 490);
  ctx.lineTo(445, 575);
  ctx.quadraticCurveTo(450, 586, 462, 578);
  ctx.stroke();

  ctx.strokeStyle = '#9E5C4E';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(405, 638);
  ctx.quadraticCurveTo(450, 652, 495, 638);
  ctx.stroke();

  return canvasToFile(c, 'sample_passport_photo.jpg', 'image/jpeg', 0.96);
}

export async function generateSampleShadowySignature(): Promise<File> {
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 300;
  const ctx = c.getContext('2d')!;

  // Simulated uneven yellow/grey phone-camera room shadow across paper
  const shadow = ctx.createLinearGradient(0, 0, c.width, c.height);
  shadow.addColorStop(0, '#D4CFC3');
  shadow.addColorStop(0.45, '#E7E3D9');
  shadow.addColorStop(0.75, '#BFB9AC');
  shadow.addColorStop(1, '#A9A295');
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, c.width, c.height);

  // Faint ruled notebook lines to demonstrate cleanup
  ctx.strokeStyle = 'rgba(130, 152, 185, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 55; y < 270; y += 52) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(c.width, y);
    ctx.stroke();
  }

  // Realistic flowing blue-black ink signature
  ctx.strokeStyle = '#122659';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(95, 195);
  ctx.bezierCurveTo(135, 85, 185, 70, 175, 178);
  ctx.bezierCurveTo(165, 225, 220, 115, 260, 145);
  ctx.bezierCurveTo(285, 165, 260, 195, 315, 168);
  ctx.bezierCurveTo(350, 145, 365, 95, 390, 172);
  ctx.bezierCurveTo(415, 212, 465, 130, 505, 160);
  ctx.bezierCurveTo(545, 185, 585, 125, 625, 152);
  ctx.stroke();

  // Signature underline flourish
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(120, 225);
  ctx.quadraticCurveTo(360, 205, 595, 218);
  ctx.stroke();

  return canvasToFile(c, 'phone_camera_signature.jpg', 'image/jpeg', 0.92);
}

export async function generateSampleThumbImpression(): Promise<File> {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 480;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#EAE7DF';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.save();
  ctx.translate(240, 240);
  ctx.rotate(-0.08);
  ctx.strokeStyle = '#18367A';
  for (let r = 18; r <= 148; r += 11) {
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.72, r * 1.05, 0, 0.25, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.restore();

  return canvasToFile(c, 'left_thumb_impression.jpg', 'image/jpeg', 0.92);
}

export async function generateSampleDeclaration(): Promise<File> {
  const c = document.createElement('canvas');
  c.width = 1000;
  c.height = 500;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1000, 500);
  grad.addColorStop(0, '#E3E0D7');
  grad.addColorStop(1, '#C5C0B5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = '#1A1C24';
  ctx.font = 'italic 34px Georgia, serif';
  ctx.fillText('I, Aarav Sharma, hereby declare that all the information', 54, 130);
  ctx.fillText('submitted by me in the application form is correct, true', 54, 210);
  ctx.fillText('and valid. I will present the supporting documents as', 54, 290);
  ctx.fillText('and when required.', 54, 370);

  return canvasToFile(c, 'handwritten_declaration.jpg', 'image/jpeg', 0.92);
}

/**
 * Generates an intentionally non-compliant RGBA PNG (with transparency + 96 DPI + wrong dimensions)
 * so the Portal Error Debugger demonstrates real binary detection and 1-click Auto-Fix.
 */
export async function generateSampleBrokenPng(): Promise<File> {
  const c = document.createElement('canvas');
  c.width = 840;
  c.height = 640;
  const ctx = c.getContext('2d')!;

  // Leave transparent corners (real RGBA alpha channel!)
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#F2F4F8';
  ctx.fillRect(40, 20, 760, 600);

  // Portrait figure
  ctx.fillStyle = '#243456';
  ctx.beginPath();
  ctx.ellipse(420, 620, 210, 160, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#E4B292';
  ctx.beginPath();
  ctx.ellipse(420, 290, 120, 155, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1B1A20';
  ctx.beginPath();
  ctx.ellipse(420, 195, 124, 82, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2A221D';
  ctx.beginPath();
  ctx.arc(375, 285, 8, 0, Math.PI * 2);
  ctx.arc(465, 285, 8, 0, Math.PI * 2);
  ctx.fill();

  return canvasToFile(c, 'rejected_screenshot_alpha_96dpi.png', 'image/png');
}

export async function generateSampleDocumentPages(): Promise<File[]> {
  const pages: File[] = [];
  const titles = [
    { name: 'marksheet_page_1.jpg', heading: 'SENIOR SECONDARY CERTIFICATE EXAMINATION', sub: 'Roll No. 2409812 · Academic Transcript Page 1' },
    { name: 'identity_proof_page_2.jpg', heading: 'GOVERNMENT IDENTITY VERIFICATION COPY', sub: 'Supporting Proof of Identity & Residence · Page 2' },
  ];

  for (const item of titles) {
    const c = document.createElement('canvas');
    c.width = 1240;
    c.height = 1754;
    const ctx = c.getContext('2d')!;

    // Slightly shaded scan paper
    ctx.fillStyle = '#ECEAE2';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#333845';
    ctx.lineWidth = 6;
    ctx.strokeRect(70, 70, c.width - 140, c.height - 140);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText(item.heading, 120, 180);

    ctx.fillStyle = '#374151';
    ctx.font = '28px sans-serif';
    ctx.fillText(item.sub, 120, 240);

    ctx.strokeStyle = '#9CA3AF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 280);
    ctx.lineTo(1120, 280);
    ctx.stroke();

    // Document table rows
    for (let i = 0; i < 14; i++) {
      const y = 350 + i * 82;
      ctx.fillStyle = i % 2 === 0 ? '#E2E0D8' : '#ECEAE2';
      ctx.fillRect(120, y - 34, 1000, 64);
      ctx.fillStyle = '#1F2937';
      ctx.font = '26px monospace';
      ctx.fillText(`0${i + 1}`.slice(-2) + `   VERIFIED RECORD FIELD ${i + 1}`, 145, y + 8);
      ctx.fillText('PASSED / CERTIFIED', 820, y + 8);
    }

    pages.push(await canvasToFile(c, item.name, 'image/jpeg', 0.94));
  }

  return pages;
}
