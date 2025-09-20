
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Modality, Part } from "@google/genai";
import { composeOverlay } from './overlay/composeOverlay';
import { ensureAspectAUTO } from './canvas/autoAspect';
import GenderSelector from './ui/GenderSelector';
import { initRatioEditor, fitCropToImage } from './ratio/attachCrop';

const loadImage = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = (err) => reject(err);
        img.src = src;
    });
}

const RatioEditor: React.FC<{src: string}> = ({src}) => {
    useEffect(() => {
        let cleanup: (() => void) | undefined;
        const photo = document.getElementById('photo') as HTMLImageElement;
        
        const initialize = () => {
            cleanup = initRatioEditor();
        };

        if (photo) {
            photo.addEventListener('load', initialize);
            // If image is already cached, onload might not fire
            if (photo.complete) {
                initialize();
            }
        }

        return () => {
            if (photo) {
                photo.removeEventListener('load', initialize);
            }
            if (cleanup) {
                cleanup();
            }
        }
    }, [src]);

    return (
        <div className="ratio-editor">
            <div className="stage" id="stage">
                <img id="photo" src={src} alt="Kadr"/>
                <div className="crop-frame" id="crop">
                    <div className="handle tl"></div><div className="handle tr"></div>
                    <div className="handle bl"></div><div className="handle br"></div>
                    <div className="handle t"></div><div className="handle b"></div>
                    <div className="handle l"></div><div className="handle r"></div>
                </div>
            </div>
        </div>
    );
};


const sceneOptions = [
    { value: "city street during the day", label: "ulica-dzień" },
    { value: "city street at night with neon lights", label: "ulica-noc" },
    { value: "rooftop bar with a city view", label: "rooftop" },
    { value: "crowded nightclub with colorful lights", label: "klub" },
    { value: "elegant banquet hall", label: "bankiet" },
    { value: "inside a historic church during a wedding", label: "ślub-kościół" },
    { value: "modern city hall office for a wedding", label: "ślub-urząd" },
    { value: "garden during the golden hour", label: "ogród-złota-godzina" },
    { value: "sunny beach with blue sky", label: "plaża-dzień" },
    { value: "beach at sunset", label: "plaża-zachód" },
    { value: "mountain landscape", label: "góry" },
    { value: "dense forest with sunbeams", label: "las" },
    { value: "city park in autumn", label: "park miejski" },
    { value: "cozy coffee shop interior", label: "kawiarnia" },
    { value: "professional photo studio with neutral background", label: "studio foto" },
    { value: "industrial loft apartment interior", label: "wnętrze loft" },
    { value: "subway platform", label: "metro/peron" },
    { value: "iconic bridge with city in background", label: "most" },
    { value: "wooden pier on a calm lake", label: "jezioro-pomost" },
    { value: "rainy city street with reflections", label: "deszcz-miasto" },
    { value: "snowy city street in winter", label: "zima-miasto" },
    { value: "music festival crowd", label: "festiwal" },
    { value: "lively house party", label: "impreza-domowa" },
    { value: "sports stadium", label: "stadion/boisko" },
    { value: "vast desert landscape", label: "pustynia" },
    { value: "tropical jungle", label: "tropiki" },
    { value: "old town market square", label: "rynek starego miasta" },
    { value: "grand ballroom", label: "sala balowa" },
    { value: "modern shopping mall", label: "galeria handlowa" },
    { value: "corporate office environment", label: "biuro" },
    { value: "street with bright neon signs", label: "ulica z neonami" },
    { value: "dark alley at night", label: "alejka nocą" },
];

const clothingOptions = [
    { value: "casual everyday wear", label: "codzienny" },
    { value: "sporty activewear", label: "sportowy" },
    { value: "elegant evening gown", label: "elegancki" },
    { value: "glamorous party dress", label: "wieczorowy" },
    { value: "trendy streetwear", label: "streetwear" },
    { value: "professional business suit", label: "biznesowy" },
    { value: "formal attire", label: "formalny" },
    { value: "beautiful wedding dress", label: "ślubny" },
    { value: "clubbing outfit", label: "imprezowy" },
    { value: "glamour style", label: "glamour" },
    { value: "boho chic", label: "boho" },
];

const cameraOptions = [
    { value: "drone shot from above", label: "dron (z góry)" },
    { value: "selfie style", label: "selfie" },
    { value: "straight-on shot", label: "na wprost" },
    { value: "3/4 portrait", label: "portret 3/4" },
    { value: "side profile view", label: "z boku" },
    { value: "low-angle shot", label: "low-angle" },
    { value: "high-angle shot", label: "high-angle" },
];

const frameOptions = [
    { value: "close-up on faces", label: "zbliżenie twarzy" },
    { value: "medium shot, half-body", label: "półpostać" },
    { value: "full-body shot", label: "cała postać" },
];

const gazeOptions = [
    { value: "looking at the camera", label: "Patrzą w obiektyw" },
    { value: "looking at each other lovingly", label: "Patrzą na siebie" },
    { value: "looking away in the same direction", label: "Patrzą w dal" },
    { value: "one looking at the camera, one looking at them", label: "Jedno patrzy w obiektyw" },
];

const interactionOptions = [
    { value: "standing close to each other, smiling", label: "Stoją blisko siebie" },
    { value: "holding hands", label: "Trzymają się za ręce" },
    { value: "hugging tightly", label: "Mocno się obejmują" },
    { value: "a gentle, romantic kiss on the lips", label: "Całują się w usta" },
    { value: "forehead kiss", label: "Pocałunek w czoło" },
    { value: "dancing together", label: "Tańczą razem" },
    { value: "laughing together", label: "Śmieją się razem" },
];

const getTimeOfDayLabel = (value: number) => {
    if (value < 15) return { label: "Wschód słońca", value: "early morning with soft, warm light (sunrise)" };
    if (value < 35) return { label: "Przedpołudnie", value: "bright morning with clear light" };
    if (value < 65) return { label: "Południe", value: "midday with bright, direct sun" };
    if (value < 85) return { label: "Złota godzina", value: "golden hour just before sunset, with long shadows" };
    if (value <= 100) return { label: "Noc", value: "night time with ambient lighting (e.g., city lights, moonlight)" };
    return { label: "Południe", value: "midday with bright, direct sun" };
};


// Define the EditModal component
const EditModal = ({ image, onClose, onUpdateImage }) => {
    const [editMode, setEditMode] = useState<'scene' | 'expand'>('scene');
    
    // State for scene change
    const [selectedScene, setSelectedScene] = useState(sceneOptions[0].value);
    const [selectedClothing, setSelectedClothing] = useState(clothingOptions[0].value);
    const [selectedCamera, setSelectedCamera] = useState(cameraOptions[0].value);
    const [selectedFrame, setSelectedFrame] = useState(frameOptions[1].value);
    const [selectedGaze, setSelectedGaze] = useState(gazeOptions[0].value);
    const [selectedInteraction, setSelectedInteraction] = useState(interactionOptions[0].value);
    const [modalTimeOfDay, setModalTimeOfDay] = useState(50);
    const [modalEditIntensity, setModalEditIntensity] = useState(45);


    const [isEditing, setIsEditing] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);
    const modalContentRef = useRef<HTMLDivElement>(null);


    useEffect(() => {
        // Prevent background scroll when modal is open
        document.body.classList.add('modal-open');
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        const handleClickOutside = (e: MouseEvent) => {
            if (modalContentRef.current && !modalContentRef.current.contains(e.target as Node)) onClose();
        }
        window.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.body.classList.remove('modal-open');
            window.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [onClose]);

    const performImageEdit = async (base64Img: string, prompt: string, maskB64?: string) => {
        setEditError(null);
        setIsEditing(true);
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY }); 
            const mimeType = base64Img.match(/data:(.*);/)?.[1] || 'image/png';
            const base64Data = base64Img.split(',')[1];
    
            const parts: Part[] = [
                { inlineData: { data: base64Data, mimeType: mimeType } },
                { text: prompt }
            ];
            if (maskB64) {
                parts.push({ inlineData: { data: maskB64.split(',')[1], mimeType: 'image/png' } });
            }
    
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image-preview',
                contents: { parts },
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT] }
            });
    
            const outPart = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
            if (!outPart?.inlineData?.data) throw new Error('Brak obrazu w odpowiedzi.');
    
            onUpdateImage(`data:image/png;base64,${outPart.inlineData.data}`, image.index);
        } catch (err:any) {
            setEditError(err?.message || String(err));
        } finally {
            setIsEditing(false);
        }
    };

    const handleSceneChange = () => {
        const prompt = `
            You are a professional photo editor. Your task is to modify the provided image based on the user's request.
            USER REQUEST:
            - Change the background to: "${selectedScene}".
            - Change the clothing of the people to a "${selectedClothing}" style.
            - Adjust the composition to a "${selectedCamera}" view with "${selectedFrame}" framing.
            - Set the time of day and lighting to: "${getTimeOfDayLabel(modalTimeOfDay).value}".
            - The people in the image should be interacting as follows: "${selectedInteraction}".
            - Their gaze should be directed as follows: "${selectedGaze}".
            - Apply an edit intensity of ${modalEditIntensity}/100.

            CRITICAL RULES:
            1. You MUST NOT change the identity, face, or body shape of the people in the image. They must remain exactly as they are, but you can adjust their pose to match the interaction.
            2. The changes must be photorealistic and seamlessly integrated.
            3. Pay extreme attention to lighting, shadows, and textures to ensure the final result looks like a single, authentic photograph.
        `;
        performImageEdit(image.src, prompt);
    };

    const handleOutpaint = async () => {
        const cropEl = document.getElementById('crop') as HTMLDivElement;
        if (!cropEl) {
            setEditError("Błąd: Nie można znaleźć ramki kadrowania.");
            return;
        }
        // Browsers might return 'auto' or empty string, get computed style
        const computedStyle = window.getComputedStyle(cropEl);
        const targetW = parseInt(computedStyle.width, 10);
        const targetH = parseInt(computedStyle.height, 10);

        if (!targetW || !targetH) {
            setEditError("Błąd: Nieprawidłowe wymiary kadrowania.");
            return;
        }

        setIsEditing(true);
        setEditError(null);
        try {
            const newImageB64 = await ensureAspectAUTO(image.src, targetW, targetH);
            onUpdateImage(newImageB64, image.index);
        } catch (err: any) {
            setEditError(err?.message || String(err));
        } finally {
            setIsEditing(false);
        }
    };

    if (!image) return null;

    return (
        <div className="edit-modal-overlay">
            <div className="edit-modal" ref={modalContentRef}>
                 {isEditing && (
                    <div className="loading-overlay-modal">
                        <div className="spinner"></div>
                        <p>Stosowanie zmian...</p>
                    </div>
                )}
                <div className="edit-modal-header">
                    <h2>Edytuj Obraz</h2>
                    <div className="edit-modal-modes">
                        <button className={`mode-btn ${editMode === 'scene' ? 'active' : ''}`} onClick={() => setEditMode('scene')}>Zmień Scenę i Ubiór</button>
                        <button className={`mode-btn ${editMode === 'expand' ? 'active' : ''}`} onClick={() => setEditMode('expand')}>Powiększ Płótno</button>
                    </div>
                    <button onClick={onClose} className="close-btn">&times;</button>
                </div>
                {editError && <p className="error-message modal-error">{editError}</p>}
                
                {editMode === 'scene' && (
                    <div className="edit-modal-body">
                        <div className="edit-modal-preview">
                            <img src={image.src} alt="Editing preview" />
                        </div>
                        <div className="edit-modal-controls">
                             <fieldset>
                                <legend>Scena i nastrój</legend>
                                <label htmlFor="modal_scene">Scena</label>
                                <select id="modal_scene" value={selectedScene} onChange={e => setSelectedScene(e.target.value)}>
                                    {sceneOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                                <label htmlFor="modal_clothing">Styl ubioru</label>
                                 <select id="modal_clothing" value={selectedClothing} onChange={e => setSelectedClothing(e.target.value)}>
                                    {clothingOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </fieldset>
                            <fieldset>
                                <legend>Interakcja</legend>
                                 <label htmlFor="modal_gaze">Kierunek spojrzenia</label>
                                <select id="modal_gaze" value={selectedGaze} onChange={e => setSelectedGaze(e.target.value)}>
                                    {gazeOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                                <label htmlFor="modal_interaction">Interakcja</label>
                                <select id="modal_interaction" value={selectedInteraction} onChange={e => setSelectedInteraction(e.target.value)}>
                                    {interactionOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </fieldset>
                            <fieldset>
                                <legend>Kompozycja</legend>
                                <label htmlFor="modal_camera">Ujęcie kamery</label>
                                <select id="modal_camera" value={selectedCamera} onChange={e => setSelectedCamera(e.target.value)}>
                                    {cameraOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                                <label htmlFor="modal_frame">Kadr</label>
                                <select id="modal_frame" value={selectedFrame} onChange={e => setSelectedFrame(e.target.value)}>
                                    {frameOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </fieldset>
                            <div className="form-group slider-group">
                                <label htmlFor="modal_time_of_day">Pora dnia: <span>{getTimeOfDayLabel(modalTimeOfDay).label}</span></label>
                                <div className="time-of-day-slider">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
                                    <input type="range" id="modal_time_of_day" min="0" max="100" value={modalTimeOfDay} onChange={(e) => setModalTimeOfDay(parseInt(e.target.value))}/>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                                </div>
                            </div>
                            <div className="form-group slider-group">
                                <label htmlFor="modal_intensywnosc_edycji">Intensywność edycji: <span>{modalEditIntensity}</span></label>
                                <input type="range" id="modal_intensywnosc_edycji" min="0" max="100" value={modalEditIntensity} onChange={(e) => setModalEditIntensity(parseInt(e.target.value))}/>
                            </div>
                            <button onClick={handleSceneChange} disabled={isEditing} className="btn btn-primary btn-apply-changes">
                                    {isEditing ? 'Pracuję...' : 'Zastosuj Zmiany'}
                            </button>
                        </div>
                    </div>
                )}

                {editMode === 'expand' && (
                    <div className="expand-canvas-container">
                        <RatioEditor src={image.src} />
                        <div className="outpaint-overlay">
                            <button onClick={handleOutpaint} disabled={isEditing} className="generate-overlay-button">
                                {isEditing ? '...' : 'Generuj'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

type Gender = 'male' | 'female';

const App = () => {
    const [baseImage, setBaseImage] = useState<string | null>(null);
    const [baseImageType, setBaseImageType] = useState<string | null>(null);
    const [gender, setGender] = useState<Gender | null>(null);
    const [generatedImages, setGeneratedImages] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [harmonizingIndex, setHarmonizingIndex] = useState<number | null>(null);
    const [progress, setProgress] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [consent, setConsent] = useState(false);
    const [applyClothingToBoth, setApplyClothingToBoth] = useState(false);
    const [forceMaskOverlay, setForceMaskOverlay] = useState(false);
    const [maskOverlayMode, setMaskOverlayMode] = useState<'smart' | 'force'>('smart');
    const [editIntensity, setEditIntensity] = useState(45);
    const [timeOfDay, setTimeOfDay] = useState(50);
    const [editingImage, setEditingImage] = useState<{src: string; index: number} | null>(null);
    const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
    
    const [isPreviewOpen, setPreviewOpen] = React.useState(false);
    const miniBtnRef = React.useRef<HTMLButtonElement | null>(null);

    // Close modal with ESC key
    React.useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
            setPreviewOpen(false);
            setFullscreenSrc(null);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, []);

    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setBaseImage(reader.result as string);
                setBaseImageType(file.type);
                setGeneratedImages([]);
                setError(null);
            };
            reader.readAsDataURL(file);
        }
    };

    const generateVariants = async () => {
        if (!baseImage) {
            setError('Proszę najpierw przesłać zdjęcie bazowe.');
            return;
        }
        if (!consent) {
            setError('Proszę potwierdzić zgodę na edycję wizerunku.');
            return;
        }
    
        setIsLoading(true);
        setError(null);
        setGeneratedImages([]);
    
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const base64Data = baseImage.split(',')[1];
    
            setProgress('Krok 1/3: Analiza zdjęcia...');
            const maskResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image-preview',
                contents: { parts: [
                    { inlineData: { data: base64Data, mimeType: baseImageType || 'image/jpeg' } },
                    { text: 'Return a precise white-on-black mask for the FOREGROUND BASE subject. Scope: face, neck, upper torso only. Keep a 12–15% margin from all edges. Do not touch image borders. Output PNG mask only. No text.' }
                ]},
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT] }
            });
    
            const maskPart = maskResponse.candidates?.[0]?.content?.parts.find(p => p.inlineData);
            if (!maskPart?.inlineData) throw new Error('FACE_INTEGRITY: Nie udało się wygenerować maski twarzy.');
    
            setProgress('Krok 2/3: Generowanie wariantów...');
            const form = document.querySelector('form') as HTMLFormElement;
            const formData = new FormData(form);
            const formProps: Record<string, string> = Object.fromEntries(formData.entries()) as any;

            const clothingInstructionForA = applyClothingToBoth 
                ? `- Person A's Clothing: You MUST change the clothing of Person A to match the selected clothing style for Person B ("${formProps.styl_ubioru_B}"). Both individuals should appear dressed for the same occasion in a cohesive manner. Do not change Person A's body or pose.`
                : '';
            
            const genderSuffix = gender === 'female'
                ? 'The base subject is a woman. The companion is a man as defined by the current preset.'
                : 'The base subject is a man. The companion is a woman as defined by the current preset.';
    
            const aiOnlyPrompt = `
                PHOTO EDITING TASK:
                - Objective: Create a photorealistic image by adding a new person (Person B) next to the original person (Person A).
                - CONTEXT: ${genderSuffix}

                - PERSON A (from original image):
                  - Identity Reference: The provided mask image identifies the face of Person A. You MUST ensure the person in the final image is unmistakably Person A, preserving their unique facial features.
                  - Head & Pose Readjustment: You HAVE PERMISSION to re-render Person A's head to a new angle or position. It is CRITICAL to adjust the orientation of their head to naturally align with their body pose and the overall scene composition. The final result must be physically plausible, avoiding any "pasted-on" or "broken neck" appearance. The head must look naturally connected to the body.
                  ${clothingInstructionForA}

                - NEW PERSON (Person B): Generate a new person with the following attributes:
                    - Gender: ${gender === 'female' ? 'Male' : 'Female'}
                    - Ethnicity: ${formProps.pochodzenie_B}
                    - Hair: ${formProps.wlosy_B}
                    - Body Type: ${formProps.sylwetka_B}
                    - Clothing Style: ${formProps.styl_ubioru_B}. The clothing should be highly realistic with visible fabric textures, seams, and natural folds.
                    - Hair Style: The hair should look natural, with individual strands, texture, and realistic highlights. Avoid a synthetic or "helmet-like" appearance.

                - SCENE & COMPOSITION:
                    - Scene: Replace the entire original background with a new one based on this theme: "${formProps.scena_typ}". REMOVE ALL OTHER PEOPLE from the original background.
                    - Time of Day: The scene should be lit according to this time of day: "${getTimeOfDayLabel(timeOfDay).value}".
                    - Camera View: ${formProps.kamera_ujecie}
                    - Framing: ${formProps.kadr}
                
                - POSE & INTERACTION:
                    - Interaction: The two people should be interacting in this way: "${formProps.interakcja}".
                    - Gaze: Their gaze should be directed as follows: "${formProps.spojrzenie}".

                - CRITICAL REALISM CONSTRAINTS:
                    - **LIGHTING IS PARAMOUNT**: The lighting on the new scene AND on both Person A and Person B MUST be perfectly cohesive. This includes matching the direction, temperature (color), and hardness of all light sources and shadows. The final image must look like it was taken with a single camera in a single environment.
                    - Skin Texture: Ensure skin looks natural, with visible pores and micro-textures. Avoid any "AI-gloss" or overly smooth, plastic-like skin.
                    - Details: Pay close attention to rendering realistic hands, jewelry, and clothing edges.
                    - Rejection criteria: ugly, deformed, disfigured, poor quality, bad anatomy, bad hands, missing fingers, extra limbs, blurry, out of focus, grainy, noisy, text, signature, watermark, logo, cartoon, drawing, painting, anime, no base-photo overlay, no duplicate of the base subject, no ghosting/halo, no face swap, no garment change.
- Do not overlay the original base photo or any semi-transparent remnants. Return a complete, flattened scene.
            `;
    
            const clientCompositePrompt = `
                PHOTO EDITING TASK:
                - Objective: Create a photorealistic image by adding a new person (Person B) next to the original person (Person A).
                - CONTEXT: ${genderSuffix}
                
                - PERSON A (from original image):
                    - You should render Person A in the scene with a natural body pose that fits the requested interaction.
                    - **IMPORTANT**: Do not worry about perfecting Person A's facial details. Their face will be overlaid with the original using a mask in a later step. Focus on a cohesive body, pose, and lighting.
                    ${clothingInstructionForA}

                - NEW PERSON (Person B): Generate a new person with the following attributes:
                    - Gender: ${gender === 'female' ? 'Male' : 'Female'}
                    - Ethnicity: ${formProps.pochodzenie_B}
                    - Hair: ${formProps.wlosy_B}
                    - Body Type: ${formProps.sylwetka_B}
                    - Clothing Style: ${formProps.styl_ubioru_B}. The clothing should be highly realistic with visible fabric textures, seams, and natural folds.
                    - Hair Style: The hair should look natural, with individual strands, texture, and realistic highlights. Avoid a synthetic or "helmet-like" appearance.

                - SCENE & COMPOSITION:
                    - Scene: Replace the entire original background with a new one based on this theme: "${formProps.scena_typ}". REMOVE ALL OTHER PEOPLE from the original background.
                    - Time of Day: The scene should be lit according to this time of day: "${getTimeOfDayLabel(timeOfDay).value}".
                    - Camera View: ${formProps.kamera_ujecie}
                    - Framing: ${formProps.kadr}
                
                - POSE & INTERACTION:
                    - Interaction: The two people should be interacting in this way: "${formProps.interakcja}".
                    - Gaze: Their gaze should be directed as follows: "${formProps.spojrzenie}".

                - CRITICAL REALISM CONSTRAINTS:
                    - **LIGHTING IS PARAMOUNT**: The lighting on the new scene AND on both Person A and Person B MUST be perfectly cohesive. This includes matching the direction, temperature (color), and hardness of all light sources and shadows. The final image must look like it was taken with a single camera in a single environment.
                    - Skin Texture: Ensure skin looks natural, with visible pores and micro-textures. Avoid any "AI-gloss" or overly smooth, plastic-like skin.
                    - Details: Pay close attention to rendering realistic hands, jewelry, and clothing edges.
                    - Rejection criteria: ugly, deformed, disfigured, poor quality, bad anatomy, bad hands, missing fingers, extra limbs, blurry, out of focus, grainy, noisy, text, signature, watermark, logo, cartoon, drawing, painting, anime, no base-photo overlay, no duplicate of the base subject, no ghosting/halo, no face swap, no garment change.
- Do not overlay the original base photo or any semi-transparent remnants. Return a complete, flattened scene.
            `;
    
            const generationPrompt = forceMaskOverlay ? clientCompositePrompt : aiOnlyPrompt;
    
            const genResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image-preview',
                contents: { parts: [
                    { inlineData: { data: base64Data, mimeType: baseImageType || 'image/jpeg' } },
                    { text: generationPrompt }
                ]},
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT], candidateCount: 1 }
            });
    
            const generatedParts = genResponse.candidates?.map(c => c.content?.parts.find(p => p.inlineData)).filter(Boolean) as Part[];
            if (!generatedParts?.length) throw new Error('Nie udało się wygenerować obrazu.');
    
            setProgress('Krok 3/3: Finalizowanie obrazu...');
            const maskImageB64 = `data:image/png;base64,${maskPart.inlineData!.data}`;

            const compositionPromises = generatedParts.map(async (part) => {
                const generatedImageB64 = `data:image/png;base64,${part.inlineData!.data}`;
                const [generated, base, mask] = await Promise.all([
                    loadImage(generatedImageB64),
                    loadImage(baseImage as string),
                    loadImage(maskImageB64)
                ]);

                return await composeOverlay({
                    enabled: forceMaskOverlay,
                    mode: maskOverlayMode,
                    generated,
                    base,
                    baseMask: mask,
                    opts: { w: generated.width, h: generated.height }
                });
            });

            const finalImages = await Promise.all(compositionPromises);
            setGeneratedImages(finalImages);

        } catch (err:any) {
            setError(err?.message || String(err));
        } finally {
            setIsLoading(false);
            setProgress('');
        }
    };
    
    const handleHarmonizeImage = async (
      e: React.MouseEvent,
      imgSrc: string,
      index: number,
      baseImg: string | null
    ) => {
      e.stopPropagation();
      setHarmonizingIndex(index);
      setError(null);
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const generatedImageData = imgSrc.split(',')[1];
        const generatedMimeType = imgSrc.match(/data:(.*);/)?.[1] || 'image/jpeg';
    
        let prompt: string;
        let contentParts: Part[];
    
        if (forceMaskOverlay) {
          // Harmonizacja całego obrazu
          prompt = `Task: Perform global color/lighting harmonization. Preserve identity. Output a single flattened image.`;
          contentParts = [
            { inlineData: { data: generatedImageData, mimeType: generatedMimeType } },
            { text: prompt }
          ];
        } else {
          // AI-only tryb – zostaje jak było
          prompt = `Refine the generated image. Preserve identity. Remove artifacts.`;
          contentParts = [
            { inlineData: { data: generatedImageData, mimeType: generatedMimeType } },
            { text: prompt }
          ];
        }
    
        const resp = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image-preview',
          contents: { parts: contentParts },
          config: { responseModalities: [Modality.IMAGE, Modality.TEXT] }
        });
    
        const out = resp.candidates?.[0]?.content?.parts.find(p => p.inlineData);
        if (!out?.inlineData?.data) throw new Error('Brak obrazu po harmonizacji.');
    
        const updated = [...generatedImages];
        updated[index] = `data:image/png;base64,${out.inlineData.data}`;
        setGeneratedImages(updated);
      } catch (err:any) {
        setError(err?.message || String(err));
      } finally {
        setHarmonizingIndex(null);
      }
    };

    const handleImageUpdate = (newSrc: string, index: number) => {
        setGeneratedImages(currentImages =>
            currentImages.map((img, i) => (i === index ? newSrc : img))
        );
        if (editingImage?.index === index) {
            setEditingImage({ src: newSrc, index }); // Keep modal open with updated image if it was being edited
        }
    };

    const handleDownloadImage = (e: React.MouseEvent, src: string) => {
        e.stopPropagation();
        const link = document.createElement('a');
        link.href = src;
        link.download = `swingers-variant-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleDeleteImage = (e: React.MouseEvent, indexToDelete: number) => {
        e.stopPropagation();
        if (window.confirm('Czy na pewno chcesz usunąć ten obraz?')) {
            setGeneratedImages(currentImages => currentImages.filter((_, index) => index !== indexToDelete));
        }
    };
    
    const handleEditClick = (e: React.MouseEvent, src: string, index: number) => {
        e.stopPropagation();
        setEditingImage({src, index});
    };

    const partnerLabel = gender === 'female' ? 'partnera' : 'partnerki';

    return (
        <div className="app-container">
            <header className="topbar">
              <div className="brand">
                <h1>swingers</h1>
                <p className="brand-tagline">Powered by M.Wojcik & AI</p>
              </div>
            
              {baseImage ? (
                <button
                  ref={miniBtnRef}
                  className="mini-preview"
                  aria-label="Pokaż duży podgląd"
                  onClick={() => setPreviewOpen(true)}
                >
                  <img src={baseImage} alt="mini podgląd" />
                </button>
              ) : (
                <div className="mini-preview mini-preview--empty" aria-hidden="true" />
              )}
            </header>

            {isPreviewOpen && baseImage && (
              <div className="preview-modal" role="dialog" aria-modal="true" onClick={() => setPreviewOpen(false)}>
                <div className="preview-modal__inner" onClick={(e) => e.stopPropagation()}>
                    <img src={baseImage} alt="Podgląd" className="preview-modal__image" />
                    <button
                        className="preview-modal__close"
                        aria-label="Zamknij podgląd"
                        onClick={() => setPreviewOpen(false)}
                    >
                        ×
                    </button>
                </div>
              </div>
            )}

            <div className="app-body">
                {editingImage && (
                    <EditModal
                        image={editingImage}
                        onClose={() => setEditingImage(null)}
                        onUpdateImage={handleImageUpdate}
                    />
                )}
                {fullscreenSrc && (
                     <div id="fullscreen-overlay" className={fullscreenSrc ? '' : 'hidden'} onClick={() => setFullscreenSrc(null)}>
                        <img id="fullscreen-image" src={fullscreenSrc} alt="Powiększony obraz" />
                    </div>
                )}
                <div className="settings-panel">
                    <form>
                        <GenderSelector value={gender} onChange={setGender} />
                        <div className="form-group full-width">
                            <button type="button" onClick={() => fileInputRef.current?.click()} className="btn" disabled={!gender}>
                                {baseImage ? 'Zmień zdjęcie' : 
                                    !gender ? 'Wybierz płeć, aby wgrać zdjęcie' :
                                    gender === 'female' ? 'Wgraj zdjęcie kobiety' : 'Wgraj zdjęcie mężczyzny'
                                }
                            </button>
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileChange}
                                accept="image/*"
                                style={{ display: 'none' }}
                                disabled={!gender}
                            />
                        </div>

                        <div className="form-grid">
                            <div className="form-group">
                                <label htmlFor="pochodzenie_B">Pochodzenie {partnerLabel}</label>
                                <select id="pochodzenie_B" name="pochodzenie_B" required>
                                    <option value="Latin">Latin</option>
                                    <option value="African">African</option>
                                    <option value="European">European</option>
                                    <option value="Asian">Asian</option>
                                    <option value="Middle Eastern">Middle Eastern</option>
                                </select>
                            </div>

                             <div className="form-group">
                                <label htmlFor="wlosy_B">Włosy {partnerLabel}</label>
                                <select id="wlosy_B" name="wlosy_B">
                                    <option value="blonde">blond</option>
                                    <option value="brown">brąz</option>
                                    <option value="black">czarne</option>
                                    <option value="red">rude</option>
                                    <option value="ombre">ombre</option>
                                    <option value="platinum blonde">platynowe</option>
                                    <option value="dark brown">ciemny brąz</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="sylwetka_B">Sylwetka {partnerLabel}</label>
                                <select id="sylwetka_B" name="sylwetka_B">
                                    <option value="slim">szczupła</option>
                                    <option value="normal">normalna</option>
                                    <option value="curvy">krągła</option>
                                    <option value="athletic">atletyczna</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="styl_ubioru_B">Styl ubioru {partnerLabel}</label>
                                <select id="styl_ubioru_B" name="styl_ubioru_B">
                                    {clothingOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </div>

                            <div className="form-group full-width">
                                <label htmlFor="scena_typ">Scena</label>
                                <select id="scena_typ" name="scena_typ" required>
                                    {sceneOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="spojrzenie">Kierunek spojrzenia</label>
                                <select id="spojrzenie" name="spojrzenie">
                                    {gazeOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </div>

                             <div className="form-group">
                                <label htmlFor="interakcja">Interakcja</label>
                                <select id="interakcja" name="interakcja">
                                    {interactionOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </div>

                             <div className="form-group">
                                <label htmlFor="kamera_ujecie">Ujęcie kamery</label>
                                <select id="kamera_ujecie" name="kamera_ujecie" required>
                                    {cameraOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </div>

                             <div className="form-group">
                                <label htmlFor="kadr">Kadr</label>
                                <select id="kadr" name="kadr">
                                    {frameOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                            </div>
                            
                             <div className="form-group full-width slider-group">
                                <label htmlFor="time_of_day">Pora dnia: <span>{getTimeOfDayLabel(timeOfDay).label}</span></label>
                                <div className="time-of-day-slider">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
                                    <input
                                        type="range"
                                        id="time_of_day"
                                        name="time_of_day"
                                        min="0"
                                        max="100"
                                        value={timeOfDay}
                                        onChange={(e) => setTimeOfDay(parseInt(e.target.value))}
                                    />
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                                </div>
                            </div>

                            <div className="form-group full-width slider-group">
                                <label htmlFor="intensywnosc_edycji">Intensywność edycji: <span>{editIntensity}</span></label>
                                <input
                                    type="range"
                                    id="intensywnosc_edycji"
                                    name="intensywnosc_edycji"
                                    min="0"
                                    max="100"
                                    value={editIntensity}
                                    onChange={(e) => setEditIntensity(parseInt(e.target.value))}
                                />
                            </div>
                        </div>
                         <div className="consent-group">
                            <input
                                type="checkbox"
                                id="consent"
                                name="consent_confirmed"
                                checked={consent}
                                onChange={(e) => setConsent(e.target.checked)}
                            />
                            <label htmlFor="consent">Posiadam prawo do wizerunku i zgadzam się na edycję</label>
                        </div>
                         <div className="consent-group">
                            <input
                                type="checkbox"
                                id="applyClothing"
                                name="apply_clothing_to_both"
                                checked={applyClothingToBoth}
                                onChange={(e) => setApplyClothingToBoth(e.target.checked)}
                            />
                            <label htmlFor="applyClothing">Zastosuj styl ubioru również na mojej postaci</label>
                        </div>

                        <div className="consent-group">
                           <input type="checkbox" id="forceMaskOverlay" checked={forceMaskOverlay} onChange={e => setForceMaskOverlay(e.target.checked)} />
                           <label htmlFor="forceMaskOverlay">Eksperymentalne → Maski</label>
                           {forceMaskOverlay && (
                                <select value={maskOverlayMode} onChange={e => setMaskOverlayMode(e.target.value as any)}>
                                    <option value="smart">Tryb: SMART</option>
                                    <option value="force">Tryb: FORCE</option>
                                </select>
                           )}
                        </div>

                        <div className="action-panel">
                            <button type="button" onClick={generateVariants} disabled={isLoading || harmonizingIndex !== null} className="btn btn-primary">
                                {isLoading ? 'Generowanie...' : '<GENERUJ>'}
                            </button>
                            {error && <p className="error-message">{error}</p>}
                        </div>
                    </form>

                    {(isLoading || generatedImages.length > 0) && (
                        <div className="output-panel">
                            <h2>Wynik</h2>
                             {isLoading && (
                                <div className="loading-container">
                                    <div className="spinner"></div>
                                    <p>{progress}</p>
                                </div>
                            )}
                            
                            {!isLoading && generatedImages.length > 0 && (
                                 <div className="results-grid">
                                    {generatedImages.map((src, index) => (
                                        <div className="result-item" key={index} onClick={() => setFullscreenSrc(src)}>
                                            {harmonizingIndex === index && (
                                                <div className="result-item-loading-overlay">
                                                    <div className="spinner-small"></div>
                                                </div>
                                            )}
                                            <img src={src} alt={`Wariant ${index + 1}`} />
                                            <button className="btn-delete" onClick={(e) => handleDeleteImage(e, index)} disabled={harmonizingIndex !== null} title="Usuń obraz">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                                            </button>
                                             <div className="result-item-actions">
                                                <button className="btn-harmonize" onClick={(e) => handleHarmonizeImage(e, src, index, baseImage)} disabled={harmonizingIndex !== null} title="Dopasuj spójność obrazu">
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18l-1.5-1.5M12 18l1.5-1.5M12 18V9"></path><path d="m9 11 1.5 1.5"></path><path d="M13.5 12.5 15 11"></path></svg>
                                                    <span>Dopasuj</span>
                                                </button>
                                                <button className="btn-edit" onClick={(e) => handleEditClick(e, src, index)} disabled={harmonizingIndex !== null} title="Edytuj obraz">
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                                                    <span>Edytuj</span>
                                                </button>
                                                <button className="btn-save" onClick={(e) => handleDownloadImage(e, src)} disabled={harmonizingIndex !== null} title="Pobierz obraz">
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
                                                    <span>Pobierz</span>
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<App />);
export default App;