package studio.dresscode.wardrobe;

import static org.junit.Assert.*;
import java.nio.FloatBuffer;
import org.junit.Test;

public class VisionNormalizationTest {
    @Test
    public void packsRgbPlanesWithClipNormalization() {
        int n = 224 * 224;
        byte[] rgba = new byte[4 * n];
        rgba[0] = (byte) 255;
        rgba[1] = (byte) 140;
        rgba[2] = (byte) 50;
        rgba[3] = (byte) 255;
        FloatBuffer image = LocalVision.normalized(false, rgba);
        assertEquals(n * 3, image.remaining());
        assertTrue(image.isDirect());
        assertEquals((1 - .48145466f) / .26862954f, image.get(0), .00001f);
        assertEquals((140f / 255 - .4578275f) / .26130258f, image.get(n), .00001f);
        assertEquals((50f / 255 - .40821073f) / .27577711f, image.get(n * 2), .00001f);
        assertEquals(-.48145466f / .26862954f, image.get(1), .00001f);
    }

    @Test
    public void matteUsesItsOwnResolutionAndStatistics() {
        byte[] rgba = new byte[4 * 320 * 320];
        FloatBuffer image = LocalVision.normalized(true, rgba);
        assertEquals(320 * 320 * 3, image.remaining());
        assertEquals(-.485f / .229f, image.get(0), .00001f);
        assertThrows(IllegalArgumentException.class, () -> LocalVision.normalized(false, rgba));
    }
}
