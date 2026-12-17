        {hasStream && current && started ? (
          classifyStream(current.url) === 'hls' ? (
            <HlsPlayer
              key={active + '-' + reloadKey}
              url={current.url}
              title={matchTitle + ' - ' + current.name}
            />
          ) : (
            <>
              <iframe
                key={active + '-' + reloadKey}
                src={withAutoplay(current.url)}
                title={matchTitle + ' - ' + current.name}
                className="absolute inset-0 w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                style={{ border: 0 }}
              />
              <img
                src="/icon-192.png"
                alt="Derby"
                className="absolute bottom-14 right-8 sm:bottom-16 sm:right-14 z-30 w-9 h-9 sm:w-11 sm:h-11 object-contain pointer-events-none select-none drop-shadow-md"
              />
            </>
          )
        ) : (
