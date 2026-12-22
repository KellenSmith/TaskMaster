"use client";

import { useState } from "react";
import Image from "next/image";
import {
    Card,
    CardContent,
    CardMedia,
    Typography,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Box,
    Chip,
    Tooltip,
    Stack,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Lock } from "@mui/icons-material";
import { formatPrice } from "../utils";
import RichTextField from "../form/RichTextField";
import { useUserContext } from "../../context/UserContext";
import ProductLanguageTranslations from "../../(pages)/products/LanguageTranslations";
import MembershipLanguageTranslations from "../../lib/membership/LanguageTranslations";
import GlobalLanguageTranslations from "../../GlobalLanguageTranslations";
import { Prisma } from "../../../prisma/generated/browser";

interface ProductCardProps {
    // Memberships show their duration
    product: Prisma.ProductGetPayload<true> & { membership?: { duration: number } | null };
    badge?: string; // Highlights the card, e.g. as the membership the user already holds
    onAddToCart?: (productId: string) => void; // eslint-disable-line no-unused-vars
    isAvailable?: boolean;
    makeAvailableText?: string;
    onClick?: () => void;
}

export default function ProductCard({
    product,
    badge,
    onAddToCart,
    isAvailable = true,
    makeAvailableText,
    onClick,
}: ProductCardProps) {
    const { language } = useUserContext();
    const [isOpen, setIsOpen] = useState(false);
    const defaultProductImage = "/images/product-placeholder.svg";
    const theme = useTheme();
    const isSmDown = useMediaQuery(theme.breakpoints.down("sm"));

    const getStockChipLabel = () => {
        if (product.stock == 0) return ProductLanguageTranslations.outOfStock[language];
        if (product.stock === null || (product.stock && product.stock > 5))
            return ProductLanguageTranslations.inStock[language];
        return `${product.stock} ${ProductLanguageTranslations.left[language]}`;
    };

    const getStockChipColor = () => {
        if (product.stock === null || (product.stock && product.stock > 5)) {
            return "success";
        }
        if (product.stock === 0) return "error";
        return `warning`;
    };

    const duration = product.membership && (
        <Typography variant="body2" color="text.secondary">
            {MembershipLanguageTranslations.durationDays[language](product.membership.duration)}
        </Typography>
    );

    return (
        <>
            <Tooltip
                title={!isAvailable && makeAvailableText ? makeAvailableText : ""}
                arrow
                placement="top"
                disableHoverListener={isAvailable}
            >
                <Card
                    sx={{
                        maxWidth: 250,
                        width: { xs: "100%", sm: "fit-content" },
                        cursor: "pointer",
                        transition: "0.3s",
                        opacity: isAvailable ? 1 : 0.6,
                        filter: isAvailable ? "none" : "grayscale(30%)",
                        "&:hover": {
                            transform: isAvailable ? "translateY(-4px)" : "none",
                            boxShadow: isAvailable ? 3 : 1,
                        },
                    }}
                    onClick={onClick || (() => setIsOpen(true))}
                >
                    <CardMedia sx={{ position: "relative", px: { xs: 1, sm: 0 } }}>
                        <Image
                            src={product.image_url || defaultProductImage}
                            alt={product.name}
                            loading="eager"
                            width={400}
                            height={400}
                            style={{
                                objectFit: "contain",
                                maxHeight: 250,
                                maxWidth: "100%",
                                width: "100%",
                            }}
                        />
                        {!isAvailable && (
                            <Box
                                sx={{
                                    position: "absolute",
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    backgroundColor: "rgba(0, 0, 0, 0.5)",
                                    borderRadius: "4px 4px 0 0",
                                }}
                            >
                                <Lock
                                    sx={{
                                        color: "white",
                                        fontSize: 48,
                                        filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.3))",
                                    }}
                                />
                            </Box>
                        )}
                    </CardMedia>
                    <CardContent>
                        <Typography gutterBottom variant="h6" component="h2">
                            {product.name}
                        </Typography>
                        {duration}
                        {badge && <Chip label={badge} size="small" sx={{ mt: 1 }} />}
                        <Stack
                            direction="row"
                            sx={{
                                mt: 2,
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: { xs: 1, sm: 0 },
                            }}
                        >
                            <Typography variant="h6" color="primary">
                                {`${formatPrice(product.price)} SEK`}
                            </Typography>
                            {product.stock !== null && (
                                <Chip
                                    label={getStockChipLabel()}
                                    color={getStockChipColor()}
                                    size="small"
                                />
                            )}
                        </Stack>
                    </CardContent>
                </Card>
            </Tooltip>
            <Dialog
                open={isOpen}
                onClose={() => setIsOpen(false)}
                maxWidth="md"
                fullWidth
                fullScreen={isSmDown}
            >
                <DialogTitle>{product.name}</DialogTitle>
                <DialogContent>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={4}>
                        <Stack
                            sx={{
                                position: "relative",
                                width: { xs: "100%", sm: 300 },
                                height: { xs: 200, sm: 300 },
                                flexShrink: 0,
                            }}
                        >
                            <Image
                                src={product.image_url || defaultProductImage}
                                alt={product.name}
                                fill
                                style={{ objectFit: "cover", borderRadius: 8 }}
                            />
                            {!isAvailable && (
                                <Stack
                                    sx={{
                                        position: "absolute",
                                        top: 0,
                                        left: 0,
                                        right: 0,
                                        bottom: 0,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        backgroundColor: "rgba(0, 0, 0, 0.5)",
                                        borderRadius: 2,
                                    }}
                                >
                                    <Lock
                                        sx={{
                                            color: "white",
                                            fontSize: 64,
                                            filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.3))",
                                        }}
                                    />
                                </Stack>
                            )}
                        </Stack>
                        <Stack
                            spacing={2}
                            sx={{
                                width: "100%",
                            }}
                        >
                            <Stack
                                direction="row"
                                sx={{
                                    justifyContent: "space-between",
                                }}
                            >
                                <Typography variant="h5" color="primary" sx={{ mt: 2 }}>
                                    {`${formatPrice(product.price)} SEK`}
                                </Typography>
                                {product.stock !== null && (
                                    <Chip label={getStockChipLabel()} color={getStockChipColor()} />
                                )}
                            </Stack>
                            {duration}
                            <RichTextField defaultValue={product.description} />
                        </Stack>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: { xs: 2, sm: 1 } }}>
                    <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={1}
                        sx={{
                            justifyContent: isSmDown ? "center" : "flex-end",
                            width: "100%",
                        }}
                    >
                        {onAddToCart && (
                            <Button
                                onClick={() => onAddToCart(product.id)}
                                disabled={!isAvailable || product.stock === 0}
                                fullWidth={isSmDown}
                                variant="contained"
                            >
                                {ProductLanguageTranslations.buyButtonLabel[language](
                                    product,
                                ).toUpperCase()}
                            </Button>
                        )}
                        <Button
                            onClick={() => setIsOpen(false)}
                            fullWidth={isSmDown}
                            variant="outlined"
                        >
                            {GlobalLanguageTranslations.cancel[language]}
                        </Button>
                    </Stack>
                </DialogActions>
            </Dialog>
        </>
    );
}
