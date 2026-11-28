import os
import random
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

def create_photorealistic_ledger():
    out_dir = Path("static/samples")
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "synthetic_test_ledger.jpg"

    width, height = 1400, 1900

    # 1. Base aged paper texture with subtle color gradient and noise
    paper = Image.new("RGB", (width, height), color=(248, 243, 230))
    draw = ImageDraw.Draw(paper)

    # Add subtle aged gradient and vignettes
    for y in range(0, height, 4):
        tint = random.randint(243, 249)
        draw.line([(0, y), (width, y)], fill=(tint, tint - 6, tint - 18), width=4)

    # 2. Add realistic ruled notebook lines
    # Red left dual margin lines
    margin_x1 = 220
    margin_x2 = 226
    draw.line([(margin_x1, 60), (margin_x1, height - 80)], fill=(215, 95, 95), width=2)
    draw.line([(margin_x2, 60), (margin_x2, height - 80)], fill=(215, 95, 95), width=1)

    # Blue horizontal notebook rules
    line_y_start = 220
    line_gap = 85
    y_lines = []
    for y in range(line_y_start, height - 180, line_gap):
        y_lines.append(y)
        # Slight line waviness for realistic paper
        draw.line([(60, y), (width - 60, y)], fill=(185, 205, 225), width=1)

    # Column vertical separators (hand-ruled)
    draw.line([(100, line_y_start), (100, height - 260)], fill=(200, 215, 230), width=1)  # No.
    draw.line([(780, line_y_start), (780, height - 260)], fill=(200, 215, 230), width=1)  # Items / Debit
    draw.line([(980, line_y_start), (980, height - 260)], fill=(200, 215, 230), width=1)  # Credit
    draw.line([(1180, line_y_start), (1180, height - 260)], fill=(200, 215, 230), width=1) # Balance

    # 3. Header Text (Shop info & page)
    # Simulated ink stamp / header
    draw.text((420, 80), "SHREE BALAJI PROVISION & GENERAL STORES", fill=(40, 45, 75))
    draw.text((540, 120), "DAILY CREDIT REGISTER (UDHAAR KHATA)", fill=(70, 75, 100))
    draw.text((1150, 90), "PAGE: 27", fill=(160, 40, 40))
    draw.text((1120, 125), "DATE: 20/11/2026", fill=(60, 60, 80))

    # Header Column Labels
    draw.text((70, 185), "S.N", fill=(70, 70, 90))
    draw.text((115, 185), "DATE", fill=(70, 70, 90))
    draw.text((250, 185), "CUSTOMER NAME & PARTICULARS", fill=(70, 70, 90))
    draw.text((810, 185), "UDHAAR (₹)", fill=(180, 40, 40))
    draw.text((1010, 185), "JAMA (₹)", fill=(30, 130, 40))
    draw.text((1205, 185), "BAKI BAL (₹)", fill=(40, 50, 90))

    # 4. Realistic Handwritten Transactions (Blue/Black ballpoint ink variations)
    ink_blue = (25, 45, 95)
    ink_dark_blue = (15, 30, 75)
    ink_black = (30, 30, 35)

    entries = [
        ("1", "02/11/26", "Ramesh Gowda (ರಮೇಶ್ ಗೌಡ) - Rice Sona Masoori 25kg", "1,850", "-", "1,850", ink_blue),
        ("2", "04/11/26", "Mohd. Shakeel - Toor Dal 2kg + Fortune Oil 5L", "940", "-", "2,790", ink_dark_blue),
        ("3", "07/11/26", "Anand Rao (ಆನಂದ್ ರಾವ್) - Sugar 5kg, Tea, Biscuits", "680", "-", "3,470", ink_blue),
        ("4", "10/11/26", "Ramesh Gowda - Cash Repayment (Jama)", "-", "1,500", "1,970", ink_black),
        ("5", "12/11/26", "Sunita Sharma (सुनीता शर्मा) - Atta 10kg + Masala", "760", "-", "2,730", ink_blue),
        ("6", "15/11/26", "Mohd. Shakeel - PhonePe UPI Received", "-", "940", "1,790", ink_dark_blue),
        ("7", "18/11/26", "Vikram Patel (विक्रम) - Groundnut Oil 15L Tin", "2,850", "-", "4,640", ink_black),
        ("8", "21/11/26", "Anand Rao - Part Payment (Cash)", "-", "500", "4,140", ink_blue),
        ("9", "24/11/26", "Pooja Stores (ಪೂಜಾ ಸ್ಟೋರ್) - Milk packets & Dahi", "1,220", "-", "5,360", ink_dark_blue),
        ("10", "27/11/26", "Vikram Patel - GPay Online Payment", "-", "1,500", "3,860", ink_black),
    ]

    for idx, (sn, dt, name, deb, cred, bal, ink) in enumerate(entries):
        y_pos = y_lines[idx] + 25
        # Slight jitter to mimic natural hand motion
        jitter_x = random.randint(-2, 2)
        jitter_y = random.randint(-1, 2)

        draw.text((75 + jitter_x, y_pos + jitter_y), sn, fill=ink)
        draw.text((115 + jitter_x, y_pos + jitter_y), dt, fill=ink)
        draw.text((245 + jitter_x, y_pos + jitter_y), name, fill=ink)

        if deb != "-":
            draw.text((840 + jitter_x, y_pos + jitter_y), deb, fill=(170, 30, 30))
        else:
            draw.text((880, y_pos), "-", fill=(120, 120, 120))

        if cred != "-":
            draw.text((1035 + jitter_x, y_pos + jitter_y), cred, fill=(20, 120, 35))
        else:
            draw.text((1080, y_pos), "-", fill=(120, 120, 120))

        draw.text((1220 + jitter_x, y_pos + jitter_y), bal, fill=(35, 45, 80))

    # 5. Stated Grand Totals at Footer
    footer_y = y_lines[11] + 15
    draw.line([(60, footer_y - 10), (width - 60, footer_y - 10)], fill=(60, 60, 80), width=2)
    draw.line([(60, footer_y + 60), (width - 60, footer_y + 60)], fill=(60, 60, 80), width=2)

    draw.text((250, footer_y + 15), "PAGE GRAND TOTAL (ಒಟ್ಟು ಮೊತ್ತ / कुल जोड़):", fill=(30, 40, 70))
    # Sum of Debits = 1850 + 940 + 680 + 760 + 2850 + 1220 = 8,300
    # Sum of Credits = 1500 + 940 + 500 + 1500 = 4,440
    # Closing Balance = 8300 - 4440 = 3,860
    draw.text((825, footer_y + 15), "₹8,300.00", fill=(180, 20, 20))
    draw.text((1020, footer_y + 15), "₹4,440.00", fill=(20, 130, 30))
    draw.text((1200, footer_y + 15), "₹3,860.00", fill=(20, 35, 90))

    # 6. Add simulated physical paper artifacts:
    # A) Subtle water/oil drop stain over row 5 (to trigger authentic low-confidence / smudge audit flag)
    stain = Image.new("RGBA", (140, 140), (210, 190, 140, 0))
    stain_draw = ImageDraw.Draw(stain)
    stain_draw.ellipse([10, 10, 130, 130], fill=(225, 205, 155, 65), outline=(190, 170, 120, 90))
    paper.paste(stain, (820, y_lines[4] + 10), mask=stain)

    # B) Merchant red round stamp
    stamp = Image.new("RGBA", (180, 180), (255, 255, 255, 0))
    stamp_draw = ImageDraw.Draw(stamp)
    stamp_draw.ellipse([10, 10, 170, 170], outline=(190, 40, 40, 180), width=3)
    stamp_draw.ellipse([25, 25, 155, 155], outline=(190, 40, 40, 120), width=1)
    stamp_draw.text((38, 70), "SHREE BALAJI", fill=(190, 40, 40, 190))
    stamp_draw.text((50, 95), "VERIFIED", fill=(190, 40, 40, 190))
    # Rotate stamp slightly
    stamp = stamp.rotate(18, resample=Image.BICUBIC)
    paper.paste(stamp, (220, footer_y + 80), mask=stamp)

    # C) Apply very subtle Gaussian Blur to simulate natural optical camera capture
    paper = paper.filter(ImageFilter.GaussianBlur(radius=0.4))

    # Save as high-quality JPEG
    paper.save(out_path, "JPEG", quality=92)
    print(f"Generated realistic synthetic ledger image: {out_path} ({width}x{height})")

if __name__ == "__main__":
    create_photorealistic_ledger()
