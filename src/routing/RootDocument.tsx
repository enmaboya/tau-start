import { HeadContent, Outlet, Scripts } from '@tanstack/react-router';

export const RootDocument = () => {
    return (
        <html lang="en">
            <head>
                <HeadContent />
            </head>

            <body>
                <Outlet />
                <Scripts />
            </body>
        </html>
    );
};
